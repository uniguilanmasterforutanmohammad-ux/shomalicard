import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PlanInterval, Prisma } from '@prisma/client';
import { priceForInterval } from '../admin/plan-pricing';
import { addPeriod } from '../admin/subscriptions.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PrismaService } from '../prisma/prisma.service';
import type { PurchasableInterval } from './dto/upgrade-plan.dto';

const ACTIVE_STATUSES = ['ACTIVE', 'TRIALING'] as const;
export const RENEWAL_WINDOW_DAYS = 5;

type PlanWithRules = Prisma.PlanGetPayload<{
  include: { features: true; limits: true };
}>;

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async overview(userId: string) {
    const now = new Date();
    const [entitlements, businessCount, plans, subscription] = await Promise.all([
      this.entitlements.forUser(userId),
      this.prisma.business.count({ where: { ownerId: userId } }),
      this.prisma.plan.findMany({
        where: { isActive: true },
        orderBy: [{ priceToman: 'asc' }, { name: 'asc' }],
        include: { features: true, limits: true },
      }),
      this.prisma.subscription.findFirst({
        where: {
          userId,
          status: { in: [...ACTIVE_STATUSES] },
          currentPeriodEnd: { gt: now },
        },
        orderBy: { currentPeriodEnd: 'desc' },
        include: { plan: { include: { features: true, limits: true } } },
      }),
    ]);

    const currentPlanRecord = entitlements.plan
      ? plans.find((plan) => plan.id === entitlements.plan?.id)
      : undefined;
    const maxBusinesses = entitlements.plan
      ? entitlements.limits.has('BUSINESS')
        ? (entitlements.limits.get('BUSINESS') ?? null)
        : null
      : null;

    await this.enforceDisplayQuota(userId, maxBusinesses);

    const currentRank = entitlements.plan
      ? rankOf(maxBusinesses, currentPlanRecord?.priceToman ?? 0)
      : null;

    return {
      plan: entitlements.plan
        ? {
            ...entitlements.plan,
            description: currentPlanRecord?.description ?? null,
            ...pricingOf(currentPlanRecord),
          }
        : null,
      usage: { businesses: businessCount, maxBusinesses },
      features: Object.fromEntries(entitlements.features),
      limits: Object.fromEntries(entitlements.limits),
      canUpgrade: businessCount > 0,
      subscription: subscription ? subscriptionInfo(subscription, now) : null,
      plans: plans.map((plan) => ({
        id: plan.id,
        code: plan.code,
        name: plan.name,
        description: plan.description,
        interval: plan.interval,
        ...pricingOf(plan),
        features: plan.features.map((feature) => ({
          feature: feature.feature,
          enabled: feature.enabled,
        })),
        limits: plan.limits.map((limit) => ({
          feature: limit.feature,
          limit: limit.limit,
        })),
        allowedLinkTypes: plan.allowedLinkTypes,
        businessLimit: businessLimitOf(plan),
        upgradable: currentRank === null || compareRank(rankOfPlan(plan), currentRank) > 0,
      })),
    };
  }

  async upgrade(userId: string, planId: string, interval: PurchasableInterval) {
    const { plan, priceToman } = await this.prepareUpgrade(userId, planId, interval);
    return this.applyUpgrade(userId, plan.id, interval, priceToman);
  }

  async prepareUpgrade(userId: string, planId: string, interval: PurchasableInterval) {
    const [plan, businessCount, entitlements] = await Promise.all([
      this.prisma.plan.findFirst({
        where: { id: planId, isActive: true },
        include: { features: true, limits: true },
      }),
      this.prisma.business.count({ where: { ownerId: userId } }),
      this.entitlements.forUser(userId),
    ]);

    if (!plan) {
      throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'طرح پیدا نشد.' });
    }
    if (businessCount === 0) {
      throw new BadRequestException({
        code: 'BUSINESS_REQUIRED',
        message: 'پیش از انتخاب طرح، یک کسب‌وکار بسازید.',
      });
    }

    const currentPlanRecord = entitlements.plan
      ? await this.prisma.plan.findUnique({
          where: { id: entitlements.plan.id },
          select: { priceToman: true },
        })
      : null;
    const currentMaxBusinesses = entitlements.plan
      ? entitlements.limits.has('BUSINESS')
        ? (entitlements.limits.get('BUSINESS') ?? null)
        : null
      : null;
    const currentRank = entitlements.plan
      ? rankOf(currentMaxBusinesses, currentPlanRecord?.priceToman ?? 0)
      : null;

    if (currentRank && compareRank(rankOfPlan(plan), currentRank) <= 0) {
      throw new ForbiddenException({
        code: 'PLAN_DOWNGRADE_NOT_ALLOWED',
        message: 'تنها ارتقای طرح امکان‌پذیر است.',
      });
    }

    return { plan, priceToman: priceForInterval(interval, plan) };
  }

  async applyUpgrade(
    userId: string,
    planId: string,
    interval: PurchasableInterval,
    priceToman: number,
  ) {
    const plan = await this.prisma.plan.findUniqueOrThrow({
      where: { id: planId },
      include: { features: true, limits: true },
    });
    await this.prisma.$transaction((tx) =>
      this.applyUpgradeTx(tx, userId, planId, interval, priceToman),
    );
    await this.enforceDisplayQuota(userId, businessLimitOf(plan));
    return this.overview(userId);
  }

  async applyUpgradeTx(
    tx: Prisma.TransactionClient,
    userId: string,
    planId: string,
    interval: PlanInterval,
    priceToman: number,
  ) {
    const start = new Date();
    const end = addPeriod(start, interval);

    await tx.subscription.updateMany({
      where: { userId, status: { in: ['ACTIVE', 'TRIALING', 'CANCELED'] } },
      data: { status: 'EXPIRED' },
    });
    await tx.subscription.create({
      data: {
        userId,
        planId,
        status: 'ACTIVE',
        interval,
        priceToman,
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
    });
  }

  async renew(userId: string, interval: PurchasableInterval) {
    const { plan, priceToman } = await this.prepareRenew(userId, interval);
    return this.applyRenew(userId, plan.id, interval, priceToman);
  }

  async prepareRenew(userId: string, interval: PurchasableInterval) {
    const now = new Date();
    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        userId,
        status: { in: [...ACTIVE_STATUSES] },
        currentPeriodEnd: { gt: now },
      },
      include: { plan: { include: { features: true, limits: true } } },
    });

    if (subscriptions.length === 0) {
      throw new NotFoundException({
        code: 'SUBSCRIPTION_NOT_FOUND',
        message: 'اشتراک فعالی برای تمدید وجود ندارد.',
      });
    }

    const latest = subscriptions.reduce((current, candidate) =>
      candidate.currentPeriodEnd > current.currentPeriodEnd ? candidate : current,
    );
    const latestEnd = latest.currentPeriodEnd.getTime();
    const daysRemaining = Math.ceil((latestEnd - now.getTime()) / 86_400_000);
    if (daysRemaining > RENEWAL_WINDOW_DAYS) {
      throw new ForbiddenException({
        code: 'RENEWAL_TOO_EARLY',
        message: `تمدید تنها در ${RENEWAL_WINDOW_DAYS.toLocaleString('fa-IR')} روز پایانی دوره امکان‌پذیر است.`,
        daysRemaining,
      });
    }

    return { plan: latest.plan, priceToman: priceForInterval(interval, latest.plan) };
  }

  async applyRenew(
    userId: string,
    planId: string,
    interval: PurchasableInterval,
    priceToman: number,
  ) {
    await this.prisma.$transaction((tx) =>
      this.applyRenewTx(tx, userId, planId, interval, priceToman),
    );
    return this.overview(userId);
  }

  async applyRenewTx(
    tx: Prisma.TransactionClient,
    userId: string,
    planId: string,
    interval: PlanInterval,
    priceToman: number,
  ) {
    const now = new Date();
    const latest = await tx.subscription.findFirst({
      where: {
        userId,
        status: { in: [...ACTIVE_STATUSES] },
        currentPeriodEnd: { gt: now },
      },
      orderBy: { currentPeriodEnd: 'desc' },
      select: { currentPeriodEnd: true },
    });

    if (!latest) {
      throw new NotFoundException({
        code: 'SUBSCRIPTION_NOT_FOUND',
        message: 'اشتراک فعالی برای تمدید وجود ندارد.',
      });
    }

    const start = latest.currentPeriodEnd;
    const end = addPeriod(start, interval);
    await tx.subscription.updateMany({
      where: { userId, status: { in: [...ACTIVE_STATUSES] } },
      data: { status: 'EXPIRED' },
    });
    await tx.subscription.create({
      data: {
        userId,
        planId,
        status: 'ACTIVE',
        interval,
        priceToman,
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
    });
  }

  private async enforceDisplayQuota(
    userId: string,
    maxBusinesses: number | null | undefined,
  ): Promise<void> {
    if (maxBusinesses === null || maxBusinesses === undefined) return;

    const published = await this.prisma.business.findMany({
      where: { ownerId: userId, status: 'PUBLISHED' },
      orderBy: [{ publishedAt: 'desc' }, { updatedAt: 'desc' }],
      select: { id: true },
    });
    if (published.length <= maxBusinesses) return;

    const toHide = published.slice(maxBusinesses).map((business) => business.id);
    await this.prisma.business.updateMany({
      where: { id: { in: toHide } },
      data: { status: 'DRAFT' },
    });
  }
}

function pricingOf(plan: PlanWithRules | null | undefined) {
  return {
    priceToman: plan?.priceToman ?? 0,
    monthlyPriceToman: plan?.monthlyPriceToman ?? 0,
    quarterlyDiscount: plan?.quarterlyDiscount ?? 0,
    semiAnnualDiscount: plan?.semiAnnualDiscount ?? 0,
    yearlyDiscount: plan?.yearlyDiscount ?? 0,
    payPerUseMarkup: plan?.payPerUseMarkup ?? 0,
  };
}

function businessLimitOf(plan: PlanWithRules): number | null {
  return plan.limits.find((limit) => limit.feature === 'BUSINESS')?.limit ?? null;
}

function rankOf(businessLimit: number | null, priceToman: number): [number, number] {
  return [businessLimit ?? Number.POSITIVE_INFINITY, priceToman];
}

function rankOfPlan(plan: PlanWithRules): [number, number] {
  return rankOf(businessLimitOf(plan), plan.priceToman);
}

function compareRank(a: [number, number], b: [number, number]): number {
  if (a[0] !== b[0]) return a[0] < b[0] ? -1 : 1;
  if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
  return 0;
}

function subscriptionInfo(
  subscription: Prisma.SubscriptionGetPayload<{
    include: { plan: { include: { features: true; limits: true } } };
  }>,
  now: Date,
) {
  const daysRemaining = Math.max(
    0,
    Math.ceil((subscription.currentPeriodEnd.getTime() - now.getTime()) / 86_400_000),
  );
  return {
    id: subscription.id,
    status: subscription.status,
    interval: subscription.interval as PlanInterval,
    priceToman: subscription.priceToman,
    currentPeriodStart: subscription.currentPeriodStart,
    currentPeriodEnd: subscription.currentPeriodEnd,
    planId: subscription.planId,
    planName: subscription.plan.name,
    monthlyPriceToman: subscription.plan.monthlyPriceToman,
    quarterlyDiscount: subscription.plan.quarterlyDiscount,
    semiAnnualDiscount: subscription.plan.semiAnnualDiscount,
    yearlyDiscount: subscription.plan.yearlyDiscount,
    payPerUseMarkup: subscription.plan.payPerUseMarkup,
    daysRemaining,
    canRenew: daysRemaining <= RENEWAL_WINDOW_DAYS,
    renewWindowDays: RENEWAL_WINDOW_DAYS,
  };
}
