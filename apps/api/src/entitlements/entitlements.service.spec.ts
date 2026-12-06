import { ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EntitlementsService } from './entitlements.service';

function createService() {
  const prisma = {
    subscription: { findMany: vi.fn() },
    business: { findUnique: vi.fn(), findMany: vi.fn() },
    adminSetting: { findUnique: vi.fn() },
    plan: { findFirst: vi.fn() },
  };
  prisma.business.findUnique.mockResolvedValue({ ownerId: 'user-1' });
  return { service: new EntitlementsService(prisma as never), prisma };
}

describe('EntitlementsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads features and limits from the account subscription plan', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findMany.mockResolvedValue([
      {
        id: 'sub-1',
        plan: {
          id: 'plan-1',
          code: 'monthly',
          name: 'ماهانه',
          interval: 'MONTHLY',
          features: [
            { feature: 'REVIEWS', enabled: false },
            { feature: 'PHOTO_UPLOAD', enabled: true },
          ],
          limits: [{ feature: 'PHOTO_UPLOAD', limit: 5 }],
          allowedLinkTypes: ['telegram', 'instagram'],
        },
      },
    ]);

    const entitlements = await service.forBusiness('business-1');

    expect(prisma.business.findUnique).toHaveBeenCalledWith({
      where: { id: 'business-1' },
      select: { ownerId: true },
    });
    expect(prisma.subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: 'user-1' }) }),
    );
    expect(entitlements.plan?.code).toBe('monthly');
    expect(entitlements.features.get('REVIEWS')).toBe(false);
    expect(entitlements.limits.get('PHOTO_UPLOAD')).toBe(5);
    expect(entitlements.allowedLinkTypes).toEqual(['telegram', 'instagram']);
  });

  it('falls back to the configured default plan', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findMany.mockResolvedValue([]);
    prisma.adminSetting.findUnique.mockResolvedValue({ value: 'plan-default' });
    prisma.plan.findFirst.mockResolvedValue({
      id: 'plan-default',
      code: 'free',
      name: 'رایگان',
      interval: 'MONTHLY',
      features: [{ feature: 'REVIEWS', enabled: true }],
      limits: [],
      allowedLinkTypes: [],
    });

    const entitlements = await service.forBusiness('business-1');

    expect(entitlements.plan?.code).toBe('free');
    expect(entitlements.features.get('REVIEWS')).toBe(true);
    expect(entitlements.allowedLinkTypes).toBeNull();
  });

  it('treats missing plans as unrestricted baseline', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findMany.mockResolvedValue([]);
    prisma.adminSetting.findUnique.mockResolvedValue(null);

    const entitlements = await service.forBusiness('business-1');

    expect(entitlements.plan).toBeNull();
    expect(entitlements.allowedLinkTypes).toBeNull();
    expect(await service.isFeatureEnabled('business-1', 'REVIEWS')).toBe(true);
    expect(await service.limitFor('business-1', 'PHOTO_UPLOAD')).toBeUndefined();
  });

  it('rejects link types outside the plan allow-list', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findMany.mockResolvedValue([
      {
        id: 'sub-1',
        plan: {
          id: 'plan-1',
          code: 'basic',
          name: 'پایه',
          interval: 'MONTHLY',
          features: [],
          limits: [],
          allowedLinkTypes: ['telegram'],
        },
      },
    ]);

    await expect(
      service.assertLinkTypesAllowed('business-1', ['telegram', 'instagram']),
    ).rejects.toMatchObject({ response: { code: 'LINK_TYPE_DISABLED', linkTypes: ['instagram'] } });
    await expect(
      service.assertLinkTypesAllowed('business-1', ['telegram']),
    ).resolves.toBeUndefined();
  });

  it('throws when a plan disables a feature', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findMany.mockResolvedValue([
      {
        id: 'sub-1',
        plan: {
          id: 'plan-1',
          code: 'basic',
          name: 'پایه',
          interval: 'MONTHLY',
          features: [{ feature: 'REVIEWS', enabled: false }],
          limits: [],
        },
      },
    ]);

    await expect(service.assertFeature('business-1', 'REVIEWS')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('distinguishes unlimited limits from missing limits', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findMany.mockResolvedValue([
      {
        id: 'sub-1',
        plan: {
          id: 'plan-1',
          code: 'unlimited',
          name: 'نامحدود',
          interval: 'YEARLY',
          features: [],
          limits: [{ feature: 'PHOTO_UPLOAD', limit: null }],
        },
      },
    ]);

    expect(await service.limitFor('business-1', 'PHOTO_UPLOAD')).toBeNull();
    expect(await service.limitFor('business-1', 'REVIEWS')).toBeUndefined();
  });

  it('uses the most generous active plan when resolving an account quota', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findMany.mockResolvedValue([
      {
        id: 'sub-free',
        plan: {
          id: 'plan-free',
          code: 'free',
          name: 'رایگان',
          interval: 'MONTHLY',
          features: [],
          limits: [{ feature: 'BUSINESS', limit: 1 }],
          allowedLinkTypes: [],
        },
      },
      {
        id: 'sub-plus',
        plan: {
          id: 'plan-plus',
          code: 'plus',
          name: 'پلاس',
          interval: 'MONTHLY',
          features: [],
          limits: [{ feature: 'BUSINESS', limit: 3 }],
          allowedLinkTypes: [],
        },
      },
    ]);

    expect(await service.maxBusinessesForUser('user-1')).toBe(3);
  });

  it('resolves contact visibility in bulk with a default-plan fallback', async () => {
    const { service, prisma } = createService();
    prisma.business.findMany.mockResolvedValue([
      { id: 'business-1', ownerId: 'user-1' },
      { id: 'business-2', ownerId: 'user-2' },
    ]);
    prisma.subscription.findMany.mockResolvedValue([
      {
        userId: 'user-1',
        plan: {
          id: 'plan-free',
          code: 'free',
          name: 'رایگان',
          interval: 'MONTHLY',
          features: [],
          limits: [],
          allowedLinkTypes: [],
          linkRules: {
            phone: { register: true, display: false },
            whatsapp: { register: true, display: false },
            website: { register: true, display: false },
            email: { register: true, display: false },
          },
        },
      },
    ]);
    prisma.adminSetting.findUnique.mockResolvedValue({ value: 'plan-default' });
    prisma.plan.findFirst.mockResolvedValue({
      id: 'plan-default',
      code: 'eco',
      name: 'اکو',
      interval: 'MONTHLY',
      features: [],
      limits: [],
      allowedLinkTypes: [],
      linkRules: null,
    });

    const visibility = await service.contactInfoEnabledMap(['business-1', 'business-2']);

    expect(visibility.get('business-1')).toBe(false);
    expect(visibility.get('business-2')).toBe(true);
  });
});
