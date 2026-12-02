import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaKind, type Media } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { BusinessesService } from './businesses.service';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_MEDIA_BYTES,
  type ConfirmMediaDto,
  type PresignMediaDto,
} from './dto/media.dto';

const KIND_LIMITS: Record<MediaKind, number> = {
  LOGO: 1,
  AVATAR: 1,
  COVER: 1,
  GALLERY: 20,
};

const SINGLE_KINDS: MediaKind[] = ['LOGO', 'AVATAR', 'COVER'];

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly businesses: BusinessesService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async presign(userId: string, businessId: string, dto: PresignMediaDto) {
    await this.businesses.assertOwned(userId, businessId);
    this.validate(dto);
    await this.entitlements.assertFeature(businessId, featureForKind(dto.kind));
    await this.assertCapacity(businessId, dto.kind);

    const extension = EXTENSIONS[dto.mimeType] ?? 'bin';
    const objectKey = `businesses/${businessId}/${dto.kind.toLowerCase()}/${randomUUID()}.${extension}`;
    const upload = await this.storage.presignPut(objectKey, dto.mimeType);

    return { objectKey, ...upload };
  }

  async confirm(userId: string, businessId: string, dto: ConfirmMediaDto): Promise<Media> {
    await this.businesses.assertOwned(userId, businessId);
    this.validate(dto);
    await this.entitlements.assertFeature(businessId, featureForKind(dto.kind));

    if (!dto.objectKey.startsWith(`businesses/${businessId}/${dto.kind.toLowerCase()}/`)) {
      throw new BadRequestException({
        code: 'MEDIA_KEY_INVALID',
        message: 'فایل رسانه‌ای متعلق به این کسب‌وکار نیست.',
      });
    }

    const head = await this.storage.head(dto.objectKey);
    if (head.size !== undefined && head.size > MAX_MEDIA_BYTES) {
      throw new BadRequestException({
        code: 'MEDIA_TOO_LARGE',
        message: 'حجم فایل بارگذاری‌شده بیش از حد مجاز است.',
      });
    }
    if (head.contentType && !ALLOWED_IMAGE_TYPES.includes(head.contentType as never)) {
      throw new BadRequestException({
        code: 'MEDIA_TYPE_INVALID',
        message: 'تنها تصاویر JPEG، PNG، WebP و AVIF پشتیبانی می‌شوند.',
      });
    }

    await this.assertCapacity(businessId, dto.kind);

    if (SINGLE_KINDS.includes(dto.kind)) {
      await this.removeExistingKind(businessId, dto.kind);
    }

    try {
      return await this.prisma.media.create({
        data: {
          businessId,
          kind: dto.kind,
          objectKey: dto.objectKey,
          mimeType: dto.mimeType,
          sizeBytes: head.size ?? dto.sizeBytes,
          width: dto.width,
          height: dto.height,
        },
      });
    } catch (error) {
      await this.storage.delete(dto.objectKey).catch(() => undefined);
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'MEDIA_ALREADY_CONFIRMED',
          message: 'این فایل رسانه‌ای قبلاً ثبت شده است.',
        });
      }
      throw error;
    }
  }

  async remove(userId: string, businessId: string, mediaId: string): Promise<void> {
    await this.businesses.assertOwned(userId, businessId);
    const media = await this.prisma.media.findFirst({
      where: { id: mediaId, businessId },
      select: { id: true, objectKey: true },
    });
    if (!media) {
      throw new NotFoundException({ code: 'MEDIA_NOT_FOUND', message: 'رسانه پیدا نشد.' });
    }

    await this.prisma.media.delete({ where: { id: media.id } });
    await this.storage.delete(media.objectKey).catch(() => undefined);
  }

  private validate(dto: PresignMediaDto): void {
    if (!ALLOWED_IMAGE_TYPES.includes(dto.mimeType as never)) {
      throw new BadRequestException({
        code: 'MEDIA_TYPE_INVALID',
        message: 'تنها تصاویر JPEG، PNG، WebP و AVIF پشتیبانی می‌شوند.',
      });
    }
    if (dto.sizeBytes > MAX_MEDIA_BYTES) {
      throw new BadRequestException({
        code: 'MEDIA_TOO_LARGE',
        message: 'حجم تصویر باید حداکثر ۵ مگابایت باشد.',
      });
    }
  }

  private async assertCapacity(businessId: string, kind: MediaKind): Promise<void> {
    if (SINGLE_KINDS.includes(kind)) return;
    const count = await this.prisma.media.count({ where: { businessId, kind } });
    const configuredLimit = await this.entitlements.limitFor(businessId, 'PHOTO_UPLOAD');
    const max =
      configuredLimit === undefined
        ? KIND_LIMITS[kind]
        : configuredLimit === null
          ? Number.POSITIVE_INFINITY
          : configuredLimit;
    if (count >= max) {
      throw new BadRequestException({
        code: 'MEDIA_LIMIT_REACHED',
        message:
          max === 1
            ? 'پیش از بارگذاری تصویر جدید، تصویر فعلی را حذف کنید.'
            : `در طرح فعلی می‌توانید حداکثر ${max.toLocaleString('fa-IR')} تصویر در گالری بارگذاری کنید.`,
      });
    }
  }

  private async removeExistingKind(businessId: string, kind: MediaKind): Promise<void> {
    const existing = await this.prisma.media.findMany({
      where: { businessId, kind },
      select: { id: true, objectKey: true },
    });
    if (existing.length === 0) return;

    await this.prisma.media.deleteMany({ where: { id: { in: existing.map((item) => item.id) } } });
    await Promise.all(
      existing.map((item) => this.storage.delete(item.objectKey).catch(() => undefined)),
    );
  }
}

function featureForKind(kind: MediaKind): 'LOGO_UPLOAD' | 'PHOTO_UPLOAD' {
  return kind === 'LOGO' || kind === 'AVATAR' ? 'LOGO_UPLOAD' : 'PHOTO_UPLOAD';
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}
