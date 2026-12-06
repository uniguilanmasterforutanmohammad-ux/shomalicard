import { ForbiddenException, Injectable } from '@nestjs/common';
import type { FeatureKey, PlanInterval } from '@prisma/client';
import {
  defaultLinkRules,
  normalizeLinkRules,
  registerableLinkTypes,
  type LinkRules,
} from '../businesses/link-types';
import { PrismaService } from '../prisma/prisma.service';

export interface BusinessEntitlements {
  subscriptionId: string | null;
  plan: { id: string; code: string; name: string; interval: PlanInterval } | null;
  features: Map<FeatureKey, boolean>;
  limits: Map<FeatureKey, number | null>;
  /** null means every link type is allowed. */
  allowedLinkTypes: string[] | null;
  /** Per-link register/display rules. */
  linkRules: LinkRules;
}

const ACTIVE_STATUSES = ['ACTIVE', 'TRIALING', 'CANCELED'] as const;

interface PlanWithRules {
  id: string;
  code: string;
  name: string;
  interval: PlanInterval;
  features: { feature: FeatureKey; enabled: boolean }[];
  limits: { feature: FeatureKey; limit: number | null }[];
  allowedLinkTypes: string[];
  linkRules?: unknown;
}

@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async forBusiness(businessId: string): Promise<BusinessEntitlements> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true },
    });
    if (!business) return this.forUser('');
    return this.forUser(business.ownerId);
  }

  /**
   * Effective plan for a user account. A subscription belongs to the account
   * and applies to every business owned by that account.
   */
  async forUser(userId: string): Promise<BusinessEntitlements> {
    const subscriptions = userId
      ? await this.prisma.subscription.findMany({
          where: {
            userId,
            status: { in: [...ACTIVE_STATUSES] },
            currentPeriodEnd: { gt: new Date() },
          },
          include: { plan: { include: { features: true, limits: true } } },
        })
      : [];

    if (subscriptions.length > 0) {
      const best = subscriptions.reduce((current, candidate) =>
        businessQuotaOf(candidate.plan) > businessQuotaOf(current.plan) ? candidate : current,
      );
      return this.fromPlan(best.plan, best.id);
    }

    const defaultPlan = await this.defaultPlan();
    if (defaultPlan) {
      return this.fromPlan(defaultPlan, null);
    }

    return this.empty();
  }

  private fromPlan(plan: PlanWithRules, subscriptionId: string | null): BusinessEntitlements {
    const linkRules = normalizeLinkRules(plan.linkRules, plan.allowedLinkTypes);
    return {
      subscriptionId,
      plan: {
        id: plan.id,
        code: plan.code,
        name: plan.name,
        interval: plan.interval,
      },
      features: new Map(plan.features.map((feature) => [feature.feature, feature.enabled])),
      limits: new Map(plan.limits.map((limit) => [limit.feature, limit.limit ?? null])),
      allowedLinkTypes: registerableLinkTypes(linkRules),
      linkRules,
    };
  }

  private empty(): BusinessEntitlements {
    return {
      subscriptionId: null,
      plan: null,
      features: new Map(),
      limits: new Map(),
      allowedLinkTypes: null,
      linkRules: defaultLinkRules(),
    };
  }

  /**
   * Maximum number of businesses the owner may create.
   * `undefined` means no plan is configured (unrestricted), `null` means unlimited.
   */
  async maxBusinessesForUser(userId: string): Promise<number | null | undefined> {
    const entitlements = await this.forUser(userId);
    if (!entitlements.plan) return undefined;
    return entitlements.limits.has('BUSINESS')
      ? (entitlements.limits.get('BUSINESS') ?? null)
      : undefined;
  }

  async contactInfoEnabledForBusiness(businessId: string): Promise<boolean> {
    const entitlements = await this.forBusiness(businessId);
    return hasVisibleContact(entitlements.linkRules);
  }

  /**
   * Resolves per-link rules for many businesses in a single query, used by the
   * public directory and detail pages.
   */
  async linkRulesMap(businessIds: string[]): Promise<Map<string, LinkRules>> {
    const map = new Map<string, LinkRules>();
    if (businessIds.length === 0) return map;

    const businesses = await this.prisma.business.findMany({
      where: { id: { in: businessIds } },
      select: { id: true, ownerId: true },
    });
    const ownerIds = [...new Set(businesses.map((business) => business.ownerId))];

    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        userId: { in: ownerIds },
        status: { in: [...ACTIVE_STATUSES] },
        currentPeriodEnd: { gt: new Date() },
      },
      include: { plan: { include: { limits: true } } },
    });

    const ownerRules = new Map<string, LinkRules>();
    const ownerQuota = new Map<string, number>();
    for (const subscription of subscriptions) {
      const quota = businessQuotaOf(subscription.plan);
      const currentQuota = ownerQuota.get(subscription.userId);
      if (currentQuota === undefined || quota > currentQuota) {
        ownerQuota.set(subscription.userId, quota);
        ownerRules.set(
          subscription.userId,
          normalizeLinkRules(subscription.plan.linkRules, subscription.plan.allowedLinkTypes),
        );
      }
    }

    const defaultPlan = await this.defaultPlan();
    const fallback = defaultPlan
      ? normalizeLinkRules(defaultPlan.linkRules, defaultPlan.allowedLinkTypes)
      : defaultLinkRules();
    for (const business of businesses) {
      map.set(business.id, ownerRules.get(business.ownerId) ?? fallback);
    }

    return map;
  }

  async contactInfoEnabledMap(businessIds: string[]): Promise<Map<string, boolean>> {
    const rules = await this.linkRulesMap(businessIds);
    const map = new Map<string, boolean>();
    for (const [id, rule] of rules) map.set(id, hasVisibleContact(rule));
    return map;
  }

  async isFeatureEnabled(businessId: string, feature: FeatureKey): Promise<boolean> {
    const entitlements = await this.forBusiness(businessId);
    return entitlements.features.get(feature) ?? true;
  }

  async assertFeature(businessId: string, feature: FeatureKey): Promise<void> {
    if (await this.isFeatureEnabled(businessId, feature)) return;
    throw new ForbiddenException({
      code: 'FEATURE_DISABLED',
      message: `این قابلیت در طرح فعلی این کسب‌وکار فعال نیست.`,
      feature,
    });
  }

  async assertLinkTypesAllowed(businessId: string, types: string[]): Promise<void> {
    if (types.length === 0) return;
    const entitlements = await this.forBusiness(businessId);
    assertLinkTypes(entitlements.allowedLinkTypes, types);
  }

  /**
   * Link policy for a business that has no subscription yet (default plan).
   */
  async allowedLinkTypesForNewBusiness(): Promise<string[] | null> {
    const plan = await this.defaultPlan();
    if (!plan) return null;
    return registerableLinkTypes(normalizeLinkRules(plan.linkRules, plan.allowedLinkTypes));
  }

  async assertLinkTypesAllowedForNewBusiness(types: string[]): Promise<void> {
    if (types.length === 0) return;
    assertLinkTypes(await this.allowedLinkTypesForNewBusiness(), types);
  }

  async limitFor(businessId: string, feature: FeatureKey): Promise<number | null | undefined> {
    const entitlements = await this.forBusiness(businessId);
    if (!entitlements.plan) return undefined;
    return entitlements.limits.has(feature)
      ? (entitlements.limits.get(feature) ?? null)
      : undefined;
  }

  private async defaultPlan() {
    const setting = await this.prisma.adminSetting.findUnique({
      where: { key: 'defaultPlanId' },
      select: { value: true },
    });
    const planId = typeof setting?.value === 'string' ? setting.value : null;
    if (!planId) return null;

    return this.prisma.plan.findFirst({
      where: { id: planId, isActive: true },
      include: { features: true, limits: true },
    });
  }
}

function assertLinkTypes(allowed: string[] | null, types: string[]): void {
  if (!allowed) return;
  const blocked = types.filter((type) => !allowed.includes(type));
  if (blocked.length === 0) return;
  throw new ForbiddenException({
    code: 'LINK_TYPE_DISABLED',
    message: `این انواع لینک در طرح فعلی مجاز نیستند: ${blocked.join('، ')}.`,
    linkTypes: blocked,
  });
}

function hasVisibleContact(rules: LinkRules): boolean {
  return (
    rules.phone.display || rules.whatsapp.display || rules.website.display || rules.email.display
  );
}

function businessQuotaOf(plan: {
  limits: { feature: FeatureKey; limit: number | null }[];
}): number {
  const limit = plan.limits.find((item) => item.feature === 'BUSINESS');
  return limit?.limit ?? Number.POSITIVE_INFINITY;
}
