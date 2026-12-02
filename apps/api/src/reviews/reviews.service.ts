import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ReviewStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import type { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly notifications: NotificationsService,
  ) {}

  async submit(userId: string, slug: string, dto: CreateReviewDto) {
    const business = await this.prisma.business.findFirst({
      where: { slug, status: 'PUBLISHED' },
      select: {
        id: true,
        name: true,
        slug: true,
        ownerId: true,
        profile: { select: { reviewsEnabled: true } },
      },
    });
    if (!business) {
      throw new NotFoundException({
        code: 'BUSINESS_NOT_FOUND',
        message: 'کسب‌وکار پیدا نشد.',
      });
    }
    if (business.profile && !business.profile.reviewsEnabled) {
      throw new ForbiddenException({
        code: 'REVIEWS_DISABLED',
        message: 'ثبت نظر برای این کسب‌وکار غیرفعال است.',
      });
    }

    await this.entitlements.assertFeature(business.id, 'REVIEWS');

    const existing = await this.prisma.review.findFirst({
      where: {
        businessId: business.id,
        authorId: userId,
        status: { in: ['PENDING', 'PUBLISHED'] },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException({
        code: 'REVIEW_ALREADY_SUBMITTED',
        message: 'شما قبلاً برای این کسب‌وکار نظر ثبت کرده‌اید.',
      });
    }

    const review = await this.prisma.review.create({
      data: {
        businessId: business.id,
        authorId: userId,
        authorName: dto.authorName?.trim() || null,
        rating: dto.rating,
        comment: dto.comment?.trim() || null,
        status: 'PENDING',
      },
      select: { id: true, status: true, createdAt: true },
    });
    await this.notifications.notifyAdmins({
      type: 'REVIEW_MODERATED',
      title: 'نظر جدید در انتظار تأیید',
      body: `${business.name} — امتیاز ${dto.rating.toLocaleString('fa-IR')} از ۵`,
      link: '/admin/reviews',
    });
    return review;
  }

  async listForAdmin(status?: ReviewStatus) {
    const [items, pending, published, rejected] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          business: { select: { id: true, slug: true, name: true } },
          author: { select: { id: true, displayName: true, phone: true, email: true } },
        },
      }),
      this.prisma.review.count({ where: { status: 'PENDING' } }),
      this.prisma.review.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.review.count({ where: { status: 'REJECTED' } }),
    ]);

    return {
      items: items.map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        authorName: review.authorName ?? review.author?.displayName ?? null,
        authorIdentifier: review.author?.phone ?? review.author?.email ?? null,
        status: review.status,
        createdAt: review.createdAt,
        business: review.business,
      })),
      counts: { PENDING: pending, PUBLISHED: published, REJECTED: rejected },
    };
  }

  async moderate(id: string, status: 'PUBLISHED' | 'REJECTED') {
    const review = await this.prisma.review.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        business: { select: { name: true, slug: true, ownerId: true } },
      },
    });
    if (!review) {
      throw new NotFoundException({ code: 'REVIEW_NOT_FOUND', message: 'نظر پیدا نشد.' });
    }

    const updated = await this.prisma.review.update({
      where: { id },
      data: { status },
      select: { id: true, status: true, updatedAt: true },
    });

    if (review.authorId) {
      await this.notifications.notify({
        userId: review.authorId,
        type: 'REVIEW_MODERATED',
        title: status === 'PUBLISHED' ? 'نظر شما تأیید و منتشر شد' : 'نظر شما تأیید نشد',
        body: review.business.name,
        link: `/b/${review.business.slug}`,
      });
    }
    if (status === 'PUBLISHED' && review.business.ownerId !== review.authorId) {
      await this.notifications.notify({
        userId: review.business.ownerId,
        type: 'REVIEW_MODERATED',
        title: 'نظر جدیدی برای کسب‌وکار شما منتشر شد',
        body: review.business.name,
        link: `/b/${review.business.slug}`,
      });
    }

    return updated;
  }
}
