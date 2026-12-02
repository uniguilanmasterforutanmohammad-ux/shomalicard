import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { PlanInterval } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AssignSubscriptionDto } from './dto/subscription.dto';

const subscriptionInclude = {
  plan: {
    select: {
      id: true,
      code: true,
      name: true,
      interval: true,
      priceToman: true,
      monthlyPriceToman: true,
      quarterlyDiscount: true,
      semiAnnualDiscount: true,
      yearlyDiscount: true,
      payPerUseMarkup: true,
    },
  },
} as const;

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listAccounts() {
    const rows = await this.prisma.user.findMany({
      where: {
        OR: [{ businesses: { some: {} } }, { subscriptions: { some: {} } }],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        displayName: true,
        phone: true,
        email: true,
        createdAt: true,
        businesses: {
          orderBy: { updatedAt: 'desc' },
          select: { id: true, name: true, slug: true, status: true },
        },
        subscriptions: {
          where: {
            status: { in: ['ACTIVE', 'TRIALING', 'CANCELED'] },
            currentPeriodEnd: { gt: new Date() },
          },
          orderBy: { currentPeriodEnd: 'desc' },
          take: 1,
          include: subscriptionInclude,
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      displayName: row.displayName,
      phone: row.phone,
      email: row.email,
      createdAt: row.createdAt,
      businessCount: row.businesses.length,
      businesses: row.businesses,
      subscription: row.subscriptions[0] ?? null,
    }));
  }

  async assign(userId: string, dto: AssignSubscriptionDto) {
    const [user, plan] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
      this.prisma.plan.findUnique({ where: { id: dto.planId } }),
    ]);
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'حساب کاربری پیدا نشد.',
      });
    }
    if (!plan) {
      throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'طرح پیدا نشد.' });
    }

    const start = dto.currentPeriodStart ? new Date(dto.currentPeriodStart) : new Date();
    const end = dto.currentPeriodEnd
      ? new Date(dto.currentPeriodEnd)
      : addPeriod(start, plan.interval);
    if (end.getTime() <= start.getTime()) {
      throw new BadRequestException({
        code: 'SUBSCRIPTION_PERIOD_INVALID',
        message: 'پایان دوره اشتراک باید بعد از شروع آن باشد.',
      });
    }

    const subscription = await this.prisma.$transaction(async (tx) => {
      await tx.subscription.updateMany({
        where: { userId, status: { in: ['ACTIVE', 'TRIALING', 'CANCELED'] } },
        data: { status: 'EXPIRED' },
      });

      return tx.subscription.create({
        data: {
          userId,
          planId: plan.id,
          status: dto.status ?? 'ACTIVE',
          interval: plan.interval,
          priceToman: plan.priceToman,
          currentPeriodStart: start,
          currentPeriodEnd: end,
        },
        include: subscriptionInclude,
      });
    });
    await this.notifications.notify({
      userId,
      type: 'SUBSCRIPTION_CHANGED',
      title: 'اشتراک شما به‌روزرسانی شد',
      body: `طرح ${plan.name} برای حساب شما فعال شد.`,
      link: '/dashboard',
    });
    return subscription;
  }

  async cancel(userId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { userId, status: { in: ['ACTIVE', 'TRIALING'] } },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (!subscription) {
      throw new NotFoundException({
        code: 'SUBSCRIPTION_NOT_FOUND',
        message: 'این حساب کاربری اشتراک فعالی ندارد.',
      });
    }

    const updated = await this.prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: 'CANCELED', cancelAtPeriodEnd: true },
      include: subscriptionInclude,
    });
    await this.notifications.notify({
      userId,
      type: 'SUBSCRIPTION_CHANGED',
      title: 'اشتراک شما لغو شد',
      body: 'اشتراک تا پایان دوره جاری فعال می‌ماند و سپس تمدید نمی‌شود.',
      link: '/dashboard',
    });
    return updated;
  }
}

export function addPeriod(start: Date, interval: PlanInterval): Date {
  const end = new Date(start);
  switch (interval) {
    case 'MONTHLY':
      end.setMonth(end.getMonth() + 1);
      break;
    case 'QUARTERLY':
      end.setMonth(end.getMonth() + 3);
      break;
    case 'SEMIANNUAL':
      end.setMonth(end.getMonth() + 6);
      break;
    case 'YEARLY':
      end.setFullYear(end.getFullYear() + 1);
      break;
    case 'PAYG':
      end.setDate(end.getDate() + 30);
      break;
  }
  return end;
}
