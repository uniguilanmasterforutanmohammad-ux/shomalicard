import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { businessDetailInclude, toBusinessDetail, type BusinessDetail } from './business.mapper';
import type {
  BusinessCardInputDto,
  BioLinkInputDto,
  BusinessProfileInputDto,
} from './dto/business-input.dto';
import type { CreateBusinessDto } from './dto/create-business.dto';
import type { UpdateBusinessDto } from './dto/update-business.dto';

export interface OwnedBusinessDetail extends BusinessDetail {
  /** null means every link type is allowed by the current plan. */
  allowedLinkTypes: string[] | null;
}

export interface BusinessSummary {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  status: string;
  publishedAt: Date | null;
  reviewNote: string | null;
  updatedAt: Date;
  city: { slug: string; name: string } | null;
  category: { slug: string; name: string } | null;
  hasCard: boolean;
  hasBioLink: boolean;
  hasProfile: boolean;
}

export interface PublicSitemapEntry {
  slug: string;
  name: string;
  tagline: string | null;
  city: { slug: string; name: string } | null;
  category: { slug: string; name: string } | null;
  updatedAt: string;
}

export interface PublicSitemapResponse {
  items: PublicSitemapEntry[];
  total: number;
}

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly entitlements: EntitlementsService,
    private readonly notifications: NotificationsService,
  ) {}

  async listMine(userId: string): Promise<BusinessSummary[]> {
    const rows = await this.prisma.business.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        slug: true,
        name: true,
        tagline: true,
        status: true,
        publishedAt: true,
        reviewNote: true,
        updatedAt: true,
        city: { select: { slug: true, name: true } },
        category: { select: { slug: true, name: true } },
        card: { select: { id: true } },
        bioLink: { select: { id: true } },
        profile: { select: { id: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      status: row.status,
      publishedAt: row.publishedAt,
      reviewNote: row.reviewNote,
      updatedAt: row.updatedAt,
      city: row.city,
      category: row.category,
      hasCard: Boolean(row.card),
      hasBioLink: Boolean(row.bioLink),
      hasProfile: Boolean(row.profile),
    }));
  }

  async getMine(userId: string, id: string): Promise<OwnedBusinessDetail> {
    await this.findOwned(userId, id);
    const business = await this.prisma.business.findUniqueOrThrow({
      where: { id },
      include: businessDetailInclude,
    });
    return this.withEntitlements(toBusinessDetail(business, (key) => this.mediaUrl(key)));
  }

  async assertOwned(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
  }

  async linkPolicy(): Promise<{ allowedLinkTypes: string[] | null }> {
    return { allowedLinkTypes: await this.entitlements.allowedLinkTypesForNewBusiness() };
  }

  async create(userId: string, dto: CreateBusinessDto): Promise<OwnedBusinessDetail> {
    await this.assertBusinessQuota(userId);
    if (!dto.citySlug || !dto.categorySlug) {
      throw new BadRequestException({
        code: 'LOCATION_REQUIRED',
        message: 'انتخاب شهر و دسته‌بندی الزامی است.',
      });
    }
    if (dto.card?.socialLinks !== undefined) {
      const types = linkTypesOf(dto.card.socialLinks);
      await this.entitlements.assertLinkTypesAllowedForNewBusiness(types);
    }
    if (dto.bioLink?.links !== undefined) {
      const types = linkTypesOf(dto.bioLink.links);
      await this.entitlements.assertLinkTypesAllowedForNewBusiness(types);
    }
    const [cityId, categoryId] = await Promise.all([
      this.resolveCity(dto.citySlug),
      this.resolveCategory(dto.categorySlug),
    ]);
    const slug = await this.uniqueNumericSlug();
    const cardPhone = await this.resolveCardPhone(userId, dto.card?.phone);
    const cardInput = {
      ...(dto.card ?? {}),
      headline: dto.card?.headline?.trim() || dto.name.trim(),
      phone: cardPhone,
    };

    const business = await this.prisma.business.create({
      data: {
        ownerId: userId,
        slug,
        name: dto.name.trim(),
        tagline: dto.tagline ?? null,
        description: dto.description ?? null,
        cityId: cityId ?? null,
        categoryId: categoryId ?? null,
        card: { create: this.cardData(cardInput) },
        bioLink: { create: this.bioLinkData(dto.bioLink) },
        profile: { create: this.profileData(dto.profile) },
      },
      include: businessDetailInclude,
    });

    return this.withEntitlements(toBusinessDetail(business, (key) => this.mediaUrl(key)));
  }

  async update(userId: string, id: string, dto: UpdateBusinessDto): Promise<OwnedBusinessDetail> {
    const existing = await this.findOwned(userId, id);
    if (dto.card?.socialLinks !== undefined) {
      await this.assertLinkTypes(id, dto.card.socialLinks);
    }
    if (dto.bioLink?.links !== undefined) {
      await this.assertLinkTypes(id, dto.bioLink.links);
    }

    const data: Prisma.BusinessUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.tagline !== undefined) data.tagline = dto.tagline;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.citySlug !== undefined) {
      const cityId = await this.resolveCity(dto.citySlug);
      data.city = cityId ? { connect: { id: cityId } } : { disconnect: true };
    }
    if (dto.categorySlug !== undefined) {
      const categoryId = await this.resolveCategory(dto.categorySlug);
      data.category = categoryId ? { connect: { id: categoryId } } : { disconnect: true };
    }
    if (dto.card) {
      const cardPhone = await this.resolveCardPhone(userId, dto.card.phone);
      data.card = {
        upsert: {
          create: this.cardData({ ...dto.card, phone: cardPhone }),
          update: this.cardData({ ...dto.card, phone: cardPhone }),
        },
      };
    }
    if (dto.bioLink) {
      data.bioLink = {
        upsert: { create: this.bioLinkData(dto.bioLink), update: this.bioLinkData(dto.bioLink) },
      };
    }
    if (dto.profile) {
      data.profile = {
        upsert: {
          create: this.profileData(dto.profile),
          update: this.profileData(dto.profile),
        },
      };
    }

    const requiresReview = existing.status === 'PUBLISHED' || existing.status === 'REJECTED';
    if (requiresReview) {
      data.status = 'PENDING_REVIEW';
      data.reviewNote = null;
      data.reviewedAt = null;
    }

    const business = await this.prisma.business.update({
      where: { id },
      data,
      include: businessDetailInclude,
    });
    if (requiresReview) {
      await this.notifications.notifyAdmins({
        type: 'BUSINESS_SUBMITTED',
        title: 'ویرایش کسب‌وکار در انتظار تأیید',
        body: business.name,
        link: `/admin/businesses/${id}`,
      });
    }
    return this.withEntitlements(toBusinessDetail(business, (key) => this.mediaUrl(key)));
  }

  async publish(userId: string, id: string): Promise<OwnedBusinessDetail> {
    const existing = await this.findOwned(userId, id);
    if (existing.status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'BUSINESS_SUSPENDED',
        message: 'کسب‌وکارهای تعلیق‌شده را نمی‌توان منتشر کرد.',
      });
    }
    if (existing.status === 'PENDING_REVIEW') {
      throw new BadRequestException({
        code: 'BUSINESS_ALREADY_IN_REVIEW',
        message: 'این کسب‌وکار در صف بررسی مدیران است.',
      });
    }
    if (existing.status === 'PUBLISHED') {
      return this.getMine(userId, id);
    }
    await this.assertDisplayQuota(userId, id);

    const business = await this.prisma.business.update({
      where: { id },
      data: { status: 'PENDING_REVIEW', reviewNote: null },
      include: businessDetailInclude,
    });
    await this.notifications.notify({
      userId,
      type: 'BUSINESS_SUBMITTED',
      title: 'درخواست انتشار کسب‌وکار ثبت شد',
      body: `${business.name} پس از تأیید مدیران نمایش داده می‌شود.`,
      link: `/dashboard/businesses/${id}`,
    });
    await this.notifications.notifyAdmins({
      type: 'BUSINESS_SUBMITTED',
      title: 'کسب‌وکار جدید در انتظار تأیید',
      body: business.name,
      link: `/admin/businesses/${id}`,
    });
    return this.withEntitlements(toBusinessDetail(business, (key) => this.mediaUrl(key)));
  }

  async unpublish(userId: string, id: string): Promise<OwnedBusinessDetail> {
    const existing = await this.findOwned(userId, id);
    if (existing.status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'BUSINESS_SUSPENDED',
        message: 'کسب‌وکار تعلیق‌شده فقط توسط مدیران قابل بازبینی است.',
      });
    }
    const business = await this.prisma.business.update({
      where: { id },
      data: { status: 'DRAFT', reviewNote: null },
      include: businessDetailInclude,
    });
    return this.withEntitlements(toBusinessDetail(business, (key) => this.mediaUrl(key)));
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.business.delete({ where: { id } });
  }

  async publicBySlug(slug: string): Promise<BusinessDetail> {
    const business = await this.prisma.business.findFirst({
      where: { slug, status: 'PUBLISHED' },
      include: businessDetailInclude,
    });
    if (!business) {
      throw new NotFoundException({
        code: 'BUSINESS_NOT_FOUND',
        message: 'کسب‌وکار پیدا نشد.',
      });
    }
    const detail = toBusinessDetail(business, (key) => this.mediaUrl(key));
    const entitlements = await this.entitlements.forBusiness(detail.id);
    const contactInfoEnabled = entitlements.features.get('CONTACT_INFO') ?? true;
    return {
      ...detail,
      contactInfoEnabled,
      ...(contactInfoEnabled
        ? {
            card: detail.card
              ? {
                  ...detail.card,
                  socialLinks: visibleLinks(detail.card.socialLinks, entitlements.allowedLinkTypes),
                }
              : null,
          }
        : {
            card: detail.card
              ? {
                  ...detail.card,
                  phone: null,
                  whatsapp: null,
                  website: null,
                  email: null,
                  address: null,
                  bankName: null,
                  bankCardNumber: null,
                  bankCardHolder: null,
                  bankSheba: null,
                  socialLinks: [],
                }
              : null,
            bioLink: detail.bioLink ? { ...detail.bioLink, links: [] } : null,
          }),
      ...(contactInfoEnabled && detail.bioLink
        ? {
            bioLink: {
              ...detail.bioLink,
              links: visibleLinks(detail.bioLink.links, entitlements.allowedLinkTypes),
            },
          }
        : {}),
    };
  }

  /**
   * فهرست سبک همه‌ی کسب‌وکارهای منتشرشده برای سایت‌مپ، فید و llms.txt.
   * فقط داده‌ی عمومی و کوتاه برمی‌گرداند تا خزنده‌ها یک درخواست بگیرند.
   */
  async publicSitemap(): Promise<PublicSitemapResponse> {
    const rows = await this.prisma.business.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ publishedAt: 'desc' }, { updatedAt: 'desc' }],
      select: {
        slug: true,
        name: true,
        tagline: true,
        publishedAt: true,
        updatedAt: true,
        city: { select: { slug: true, name: true } },
        category: { select: { slug: true, name: true } },
      },
    });

    const items: PublicSitemapEntry[] = rows.map((row) => ({
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      city: row.city,
      category: row.category,
      updatedAt: (row.publishedAt ?? row.updatedAt).toISOString(),
    }));

    return { items, total: items.length };
  }

  private async assertBusinessQuota(userId: string): Promise<void> {
    const limit = await this.entitlements.maxBusinessesForUser(userId);
    if (limit === undefined || limit === null) return;

    const count = await this.prisma.business.count({ where: { ownerId: userId } });
    if (count >= limit) {
      throw new ForbiddenException({
        code: 'BUSINESS_LIMIT_REACHED',
        message: `طرح فعلی شما اجازه ساخت حداکثر ${limit.toLocaleString('fa-IR')} کسب‌وکار را می‌دهد.`,
        limit,
        count,
      });
    }
  }

  private async assertDisplayQuota(userId: string, id: string): Promise<void> {
    const limit = await this.entitlements.maxBusinessesForUser(userId);
    if (limit === undefined || limit === null) return;

    const published = await this.prisma.business.count({
      where: {
        ownerId: userId,
        status: { in: ['PUBLISHED', 'PENDING_REVIEW'] },
        NOT: { id },
      },
    });
    if (published >= limit) {
      throw new ForbiddenException({
        code: 'BUSINESS_DISPLAY_LIMIT_REACHED',
        message: `طرح فعلی شما اجازه نمایش حداکثر ${limit.toLocaleString('fa-IR')} کسب‌وکار را می‌دهد.`,
        limit,
      });
    }
  }

  private async findOwned(userId: string, id: string) {
    const business = await this.prisma.business.findFirst({
      where: { id, ownerId: userId },
      select: { id: true, name: true, slug: true, status: true, publishedAt: true },
    });
    if (!business) {
      throw new NotFoundException({
        code: 'BUSINESS_NOT_FOUND',
        message: 'کسب‌وکار پیدا نشد.',
      });
    }
    return business;
  }

  private async withEntitlements(detail: BusinessDetail): Promise<OwnedBusinessDetail> {
    const entitlements = await this.entitlements.forBusiness(detail.id);
    return { ...detail, allowedLinkTypes: entitlements.allowedLinkTypes };
  }

  private async assertLinkTypes(
    businessId: string,
    links: { type?: string | null }[],
  ): Promise<void> {
    await this.entitlements.assertLinkTypesAllowed(businessId, linkTypesOf(links));
  }

  private async resolveCity(slug?: string | null): Promise<string | null> {
    if (!slug) return null;
    const city = await this.prisma.city.findUnique({ where: { slug }, select: { id: true } });
    if (!city) {
      throw new BadRequestException({ code: 'CITY_NOT_FOUND', message: 'شهر پیدا نشد.' });
    }
    return city.id;
  }

  private async resolveCategory(slug?: string | null): Promise<string | null> {
    if (!slug) return null;
    const category = await this.prisma.category.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'دسته‌بندی پیدا نشد.',
      });
    }
    return category.id;
  }

  /**
   * The card phone must be the owner's login phone or one of their verified
   * profile phones. Anything else is rejected so biolinks only expose verified
   * contact numbers.
   */
  private async resolveCardPhone(
    userId: string,
    requested?: string | null,
  ): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true },
    });
    const loginPhone = user?.phone ?? null;
    const normalized = requested?.replace(/\D/g, '') ?? null;
    if (!normalized) return loginPhone;
    if (loginPhone && normalized === loginPhone.replace(/\D/g, '')) return loginPhone;

    const verified = await this.prisma.userPhone.findFirst({
      where: { userId, phone: normalized },
      select: { phone: true },
    });
    if (!verified) {
      throw new BadRequestException({
        code: 'PHONE_NOT_VERIFIED',
        message: 'این شماره در پروفایل تأییدشده شما نیست. ابتدا آن را در پروفایل تأیید کنید.',
      });
    }
    return verified.phone;
  }

  /** Business URLs are a short, unique 5-digit number chosen by the server. */
  private async uniqueNumericSlug(): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = String(10000 + Math.floor(Math.random() * 90000));
      const existing = await this.prisma.business.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!existing) return candidate;
    }

    throw new BadRequestException({
      code: 'SLUG_UNAVAILABLE',
      message: 'امکان ساخت نشانی یکتا وجود نداشت. دوباره تلاش کنید.',
    });
  }

  private cardData(input?: BusinessCardInputDto): Prisma.BusinessCardCreateWithoutBusinessInput {
    return {
      ...(input?.headline !== undefined ? { headline: input.headline } : {}),
      ...(input?.about !== undefined ? { about: input.about } : {}),
      ...(input?.phone !== undefined ? { phone: input.phone } : {}),
      ...(input?.whatsapp !== undefined ? { whatsapp: input.whatsapp } : {}),
      ...(input?.website !== undefined ? { website: input.website } : {}),
      ...(input?.email !== undefined ? { email: input.email } : {}),
      ...(input?.address !== undefined ? { address: input.address } : {}),
      ...(input?.bankName !== undefined ? { bankName: input.bankName } : {}),
      ...(input?.bankCardNumber !== undefined ? { bankCardNumber: input.bankCardNumber } : {}),
      ...(input?.bankCardHolder !== undefined ? { bankCardHolder: input.bankCardHolder } : {}),
      ...(input?.bankSheba !== undefined ? { bankSheba: input.bankSheba } : {}),
      ...(input?.socialLinks !== undefined
        ? { socialLinks: input.socialLinks as unknown as Prisma.InputJsonValue }
        : {}),
      ...(input?.isActive !== undefined ? { isActive: input.isActive } : {}),
    };
  }

  private bioLinkData(input?: BioLinkInputDto): Prisma.BioLinkCreateWithoutBusinessInput {
    return {
      ...(input?.title !== undefined ? { title: input.title } : {}),
      ...(input?.bio !== undefined ? { bio: input.bio } : {}),
      ...(input?.links !== undefined
        ? { links: input.links as unknown as Prisma.InputJsonValue }
        : {}),
      ...(input?.isActive !== undefined ? { isActive: input.isActive } : {}),
    };
  }

  private profileData(
    input?: BusinessProfileInputDto,
  ): Prisma.BusinessProfileCreateWithoutBusinessInput {
    return {
      ...(input?.headline !== undefined ? { headline: input.headline } : {}),
      ...(input?.about !== undefined ? { about: input.about } : {}),
      // Gallery, reviews and rating are always visible now.
      galleryEnabled: true,
      reviewsEnabled: true,
      ratingEnabled: true,
    };
  }

  private mediaUrl(objectKey?: string): string | null {
    const base = this.config.get<string>('S3_PUBLIC_URL');
    if (!base || !objectKey) return null;
    return `${base.replace(/\/$/, '')}/${objectKey}`;
  }
}

function linkTypesOf(links: { type?: string | null }[]): string[] {
  return links
    .map((link) => link.type)
    .filter((type): type is string => typeof type === 'string' && type.length > 0);
}

function visibleLinks<T extends { type?: string | null }>(
  links: T[],
  allowed: string[] | null,
): T[] {
  if (!allowed) return links;
  return links.filter((link) => !link.type || allowed.includes(link.type));
}
