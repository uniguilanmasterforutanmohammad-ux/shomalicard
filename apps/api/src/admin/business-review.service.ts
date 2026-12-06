import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { businessDetailInclude, toBusinessDetail } from '../businesses/business.mapper';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import type { AdminBusinessQueryDto } from './dto/admin-business-query.dto';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const listSelect = {
  id: true,
  name: true,
  slug: true,
  status: true,
  publishedAt: true,
  reviewNote: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: { id: true, displayName: true, phone: true, email: true } },
  city: { select: { name: true } },
  category: { select: { name: true } },
  card: { select: { id: true } },
  bioLink: { select: { id: true } },
  profile: { select: { id: true } },
  _count: { select: { media: true, reviews: true } },
} as const;

@Injectable()
export class BusinessReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(query: AdminBusinessQueryDto) {
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const pageSize = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Math.floor(query.pageSize ?? DEFAULT_PAGE_SIZE)),
    );
    const search = query.search?.trim();

    const or: Prisma.BusinessWhereInput[] = [];
    if (search) {
      or.push(
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        { owner: { email: { contains: search, mode: 'insensitive' } } },
        { owner: { phone: { contains: search } } },
        { owner: { displayName: { contains: search, mode: 'insensitive' } } },
      );
    }

    const where: Prisma.BusinessWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(or.length > 0 ? { OR: or } : {}),
    };

    const [total, rows, pendingCount] = await Promise.all([
      this.prisma.business.count({ where }),
      this.prisma.business.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: listSelect,
      }),
      this.prisma.business.count({ where: { status: 'PENDING_REVIEW' } }),
    ]);

    return {
      items: rows.map(({ _count, card, bioLink, profile, ...row }) => ({
        ...row,
        hasCard: Boolean(card),
        hasBioLink: Boolean(bioLink),
        hasProfile: Boolean(profile),
        mediaCount: _count.media,
        reviewCount: _count.reviews,
      })),
      total,
      page,
      pageSize,
      pendingCount,
    };
  }

  async detail(id: string) {
    const business = await this.prisma.business.findUnique({
      where: { id },
      include: {
        ...businessDetailInclude,
        owner: {
          select: {
            id: true,
            displayName: true,
            phone: true,
            email: true,
            wallet: { select: { balanceToman: true } },
            phones: {
              orderBy: { createdAt: 'desc' },
              select: { id: true, phone: true, label: true, verifiedAt: true },
            },
            bankCards: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                cardNumber: true,
                bankName: true,
                holderName: true,
                sheba: true,
                verifiedAt: true,
              },
            },
          },
        },
      },
    });
    if (!business) {
      throw new NotFoundException({
        code: 'BUSINESS_NOT_FOUND',
        message: 'کسب‌وکار پیدا نشد.',
      });
    }

    return {
      ...toBusinessDetail(business, (key) => (key ? this.storage.publicUrlFor(key) : null)),
      owner: business.owner,
    };
  }

  async approve(id: string) {
    const existing = await this.requireBusiness(id);
    const business = await this.prisma.business.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: existing.publishedAt ?? new Date(),
        reviewedAt: new Date(),
        reviewNote: null,
      },
      select: { id: true, status: true, publishedAt: true },
    });
    await this.notifications.notify({
      userId: existing.ownerId,
      type: 'BUSINESS_APPROVED',
      title: 'کسب‌وکار شما تأیید و منتشر شد',
      body: existing.name,
      link: `/b/${existing.slug}`,
    });
    return business;
  }

  async reject(id: string, note?: string) {
    const trimmed = note?.trim();
    if (!trimmed || trimmed.length < 3) {
      throw new BadRequestException({
        code: 'REVIEW_NOTE_REQUIRED',
        message: 'برای رد کسب‌وکار، دلیل بررسی را بنویسید.',
      });
    }
    const existing = await this.requireBusiness(id);
    const business = await this.prisma.business.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
        reviewNote: trimmed,
      },
      select: { id: true, status: true, reviewNote: true },
    });
    await this.notifications.notify({
      userId: existing.ownerId,
      type: 'BUSINESS_REJECTED',
      title: 'کسب‌وکار شما تأیید نشد',
      body: trimmed,
      link: `/dashboard/businesses/${id}`,
    });
    return business;
  }

  async suspend(id: string, note?: string) {
    const existing = await this.requireBusiness(id);
    const business = await this.prisma.business.update({
      where: { id },
      data: {
        status: 'SUSPENDED',
        reviewedAt: new Date(),
        reviewNote: note?.trim() || null,
      },
      select: { id: true, status: true, reviewNote: true },
    });
    await this.notifications.notify({
      userId: existing.ownerId,
      type: 'BUSINESS_SUSPENDED',
      title: 'کسب‌وکار شما تعلیق شد',
      body: note?.trim() || 'برای اطلاعات بیشتر با پشتیبانی تماس بگیرید.',
      link: `/dashboard/businesses/${id}`,
    });
    return business;
  }

  private async requireBusiness(id: string) {
    const business = await this.prisma.business.findUnique({
      where: { id },
      select: { id: true, name: true, slug: true, ownerId: true, publishedAt: true },
    });
    if (!business) {
      throw new NotFoundException({
        code: 'BUSINESS_NOT_FOUND',
        message: 'کسب‌وکار پیدا نشد.',
      });
    }
    return business;
  }
}
