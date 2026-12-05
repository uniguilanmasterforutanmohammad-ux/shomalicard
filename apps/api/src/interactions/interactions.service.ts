import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface InteractionStatus {
  liked: boolean;
  saved: boolean;
}

@Injectable()
export class InteractionsService {
  constructor(private readonly prisma: PrismaService) {}

  async statuses(
    userId: string,
    businessIds: string[],
  ): Promise<Record<string, InteractionStatus>> {
    const ids = [...new Set(businessIds.filter(Boolean))].slice(0, 100);
    const result: Record<string, InteractionStatus> = Object.fromEntries(
      ids.map((id) => [id, { liked: false, saved: false }]),
    );
    if (ids.length === 0) return result;

    const [likes, saves] = await Promise.all([
      this.prisma.businessLike.findMany({
        where: { userId, businessId: { in: ids } },
        select: { businessId: true },
      }),
      this.prisma.businessSave.findMany({
        where: { userId, businessId: { in: ids } },
        select: { businessId: true },
      }),
    ]);
    for (const like of likes) {
      if (result[like.businessId]) result[like.businessId].liked = true;
    }
    for (const save of saves) {
      if (result[save.businessId]) result[save.businessId].saved = true;
    }
    return result;
  }

  async toggleLike(userId: string, businessId: string) {
    await this.requirePublished(businessId);
    const existing = await this.prisma.businessLike.findUnique({
      where: { userId_businessId: { userId, businessId } },
      select: { id: true },
    });
    if (existing) {
      await this.prisma.businessLike.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.businessLike.create({ data: { userId, businessId } });
    }
    const likeCount = await this.prisma.businessLike.count({ where: { businessId } });
    return { liked: !existing, likeCount };
  }

  async toggleSave(userId: string, businessId: string) {
    await this.requirePublished(businessId);
    const existing = await this.prisma.businessSave.findUnique({
      where: { userId_businessId: { userId, businessId } },
      select: { id: true },
    });
    if (existing) {
      await this.prisma.businessSave.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.businessSave.create({ data: { userId, businessId } });
    }
    const saveCount = await this.prisma.businessSave.count({ where: { businessId } });
    return { saved: !existing, saveCount };
  }

  private async requirePublished(businessId: string): Promise<void> {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, status: 'PUBLISHED' },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException({
        code: 'BUSINESS_NOT_FOUND',
        message: 'کسب‌وکار پیدا نشد.',
      });
    }
  }
}
