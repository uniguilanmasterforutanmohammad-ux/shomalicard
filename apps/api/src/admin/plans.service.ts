import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeLinkRules, registerableLinkTypes } from '../businesses/link-types';
import type { CreatePlanDto, UpdatePlanDto } from './dto/plan.dto';
import { priceForInterval, type PlanPricingConfig } from './plan-pricing';

const planInclude = {
  features: { orderBy: { feature: 'asc' } },
  limits: { orderBy: { feature: 'asc' } },
  _count: { select: { subscriptions: true } },
} satisfies Prisma.PlanInclude;

@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const now = new Date();
    const [plans, defaultSetting, activeSubscriptions, totalUsers] = await Promise.all([
      this.prisma.plan.findMany({
        orderBy: [{ interval: 'asc' }, { priceToman: 'asc' }],
        include: planInclude,
      }),
      this.prisma.adminSetting.findUnique({
        where: { key: 'defaultPlanId' },
        select: { value: true },
      }),
      this.prisma.subscription.findMany({
        where: {
          status: { in: ['ACTIVE', 'TRIALING', 'CANCELED'] },
          currentPeriodEnd: { gt: now },
        },
        select: { planId: true, userId: true },
      }),
      this.prisma.user.count(),
    ]);

    const defaultPlanId = typeof defaultSetting?.value === 'string' ? defaultSetting.value : null;
    const usersByPlan = new Map<string, Set<string>>();
    for (const subscription of activeSubscriptions) {
      const users = usersByPlan.get(subscription.planId) ?? new Set<string>();
      users.add(subscription.userId);
      usersByPlan.set(subscription.planId, users);
    }
    // Users without an active paid subscription fall back to the default plan.
    const paidUsers = new Set(
      activeSubscriptions
        .filter((subscription) => subscription.planId !== defaultPlanId)
        .map((subscription) => subscription.userId),
    );

    return plans.map((plan) => ({
      ...plan,
      subscriberCount:
        plan.id === defaultPlanId
          ? Math.max(0, totalUsers - paidUsers.size)
          : (usersByPlan.get(plan.id)?.size ?? 0),
    }));
  }

  async create(dto: CreatePlanDto) {
    const linkRules = dto.linkRules ? normalizeLinkRules(dto.linkRules) : null;
    const pricing: PlanPricingConfig = {
      monthlyPriceToman: dto.monthlyPriceToman ?? dto.priceToman ?? 0,
      quarterlyDiscount: dto.quarterlyDiscount ?? 0,
      semiAnnualDiscount: dto.semiAnnualDiscount ?? 0,
      yearlyDiscount: dto.yearlyDiscount ?? 0,
      payPerUseMarkup: dto.payPerUseMarkup ?? 0,
    };
    try {
      return await this.prisma.plan.create({
        data: {
          code: dto.code,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          interval: dto.interval,
          priceToman: dto.priceToman ?? priceForInterval(dto.interval, pricing),
          ...pricing,
          isActive: dto.isActive ?? true,
          allowedLinkTypes: linkRules
            ? (registerableLinkTypes(linkRules) ?? [])
            : (dto.allowedLinkTypes ?? []),
          ...(linkRules ? { linkRules: linkRules as unknown as Prisma.InputJsonValue } : {}),
          features: dto.features?.length
            ? { create: dto.features.map((feature) => ({ ...feature })) }
            : undefined,
          limits: dto.limits?.length
            ? { create: dto.limits.map((limit) => ({ ...limit })) }
            : undefined,
        },
        include: planInclude,
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw planCodeTaken();
      throw error;
    }
  }

  async update(id: string, dto: UpdatePlanDto) {
    const existing = await this.prisma.plan.findUnique({
      where: { id },
      select: {
        id: true,
        interval: true,
        monthlyPriceToman: true,
        quarterlyDiscount: true,
        semiAnnualDiscount: true,
        yearlyDiscount: true,
        payPerUseMarkup: true,
      },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'طرح پیدا نشد.' });
    }

    const pricing: PlanPricingConfig = {
      monthlyPriceToman: dto.monthlyPriceToman ?? existing.monthlyPriceToman,
      quarterlyDiscount: dto.quarterlyDiscount ?? existing.quarterlyDiscount,
      semiAnnualDiscount: dto.semiAnnualDiscount ?? existing.semiAnnualDiscount,
      yearlyDiscount: dto.yearlyDiscount ?? existing.yearlyDiscount,
      payPerUseMarkup: dto.payPerUseMarkup ?? existing.payPerUseMarkup,
    };
    const pricingChanged =
      dto.monthlyPriceToman !== undefined ||
      dto.quarterlyDiscount !== undefined ||
      dto.semiAnnualDiscount !== undefined ||
      dto.yearlyDiscount !== undefined ||
      dto.payPerUseMarkup !== undefined ||
      dto.interval !== undefined;
    const priceToman = pricingChanged
      ? priceForInterval(dto.interval ?? existing.interval, pricing)
      : dto.priceToman;

    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.plan.update({
          where: { id },
          data: {
            ...(dto.code !== undefined ? { code: dto.code } : {}),
            ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
            ...(dto.description !== undefined
              ? { description: dto.description?.trim() || null }
              : {}),
            ...(dto.interval !== undefined ? { interval: dto.interval } : {}),
            ...(priceToman !== undefined ? { priceToman } : {}),
            ...(dto.monthlyPriceToman !== undefined
              ? { monthlyPriceToman: dto.monthlyPriceToman }
              : {}),
            ...(dto.quarterlyDiscount !== undefined
              ? { quarterlyDiscount: dto.quarterlyDiscount }
              : {}),
            ...(dto.semiAnnualDiscount !== undefined
              ? { semiAnnualDiscount: dto.semiAnnualDiscount }
              : {}),
            ...(dto.yearlyDiscount !== undefined ? { yearlyDiscount: dto.yearlyDiscount } : {}),
            ...(dto.payPerUseMarkup !== undefined ? { payPerUseMarkup: dto.payPerUseMarkup } : {}),
            ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
            ...(dto.linkRules !== undefined
              ? {
                  linkRules: dto.linkRules
                    ? (normalizeLinkRules(dto.linkRules) as unknown as Prisma.InputJsonValue)
                    : Prisma.JsonNull,
                  allowedLinkTypes: dto.linkRules
                    ? (registerableLinkTypes(normalizeLinkRules(dto.linkRules)) ?? [])
                    : [],
                }
              : dto.allowedLinkTypes !== undefined
                ? { allowedLinkTypes: dto.allowedLinkTypes }
                : {}),
          },
        });

        if (dto.features !== undefined) {
          await tx.planFeature.deleteMany({ where: { planId: id } });
          if (dto.features.length > 0) {
            await tx.planFeature.createMany({
              data: dto.features.map((feature) => ({ planId: id, ...feature })),
            });
          }
        }

        if (dto.limits !== undefined) {
          await tx.planLimit.deleteMany({ where: { planId: id } });
          if (dto.limits.length > 0) {
            await tx.planLimit.createMany({
              data: dto.limits.map((limit) => ({ planId: id, ...limit })),
            });
          }
        }

        return tx.plan.findUniqueOrThrow({ where: { id }, include: planInclude });
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw planCodeTaken();
      throw error;
    }
  }

  async remove(id: string) {
    const existing = await this.prisma.plan.findUnique({
      where: { id },
      select: { id: true, _count: { select: { subscriptions: true } } },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'طرح پیدا نشد.' });
    }
    if (existing._count.subscriptions > 0) {
      throw new ConflictException({
        code: 'PLAN_IN_USE',
        message: 'این طرح اشتراک فعال دارد و قابل حذف نیست.',
      });
    }
    await this.prisma.plan.delete({ where: { id } });
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

function planCodeTaken(): ConflictException {
  return new ConflictException({
    code: 'PLAN_CODE_TAKEN',
    message: 'طرحی با این کد از قبل وجود دارد.',
  });
}
