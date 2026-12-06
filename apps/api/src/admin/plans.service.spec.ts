import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlansService } from './plans.service';

function createService() {
  const tx = {
    plan: { update: vi.fn(), findUniqueOrThrow: vi.fn() },
    planFeature: { deleteMany: vi.fn(), createMany: vi.fn() },
    planLimit: { deleteMany: vi.fn(), createMany: vi.fn() },
  };
  const prisma = {
    plan: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    adminSetting: { findUnique: vi.fn().mockResolvedValue(null) },
    subscription: { findMany: vi.fn().mockResolvedValue([]) },
    user: { count: vi.fn().mockResolvedValue(0) },
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  };
  return { service: new PlansService(prisma as never), prisma, tx };
}

describe('PlansService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a plan with features and limits', async () => {
    const { service, prisma } = createService();
    prisma.plan.create.mockResolvedValue({ id: 'plan-1' });

    await service.create({
      code: 'monthly',
      name: 'ماهانه',
      interval: 'MONTHLY',
      priceToman: 10000,
      features: [{ feature: 'REVIEWS', enabled: true }],
      limits: [{ feature: 'PHOTO_UPLOAD', limit: 5 }],
    });

    expect(prisma.plan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          code: 'monthly',
          priceToman: 10000,
          features: { create: [{ feature: 'REVIEWS', enabled: true }] },
          limits: { create: [{ feature: 'PHOTO_UPLOAD', limit: 5 }] },
        }),
      }),
    );
  });

  it('counts users who fall back to the default plan', async () => {
    const { service, prisma } = createService();
    prisma.plan.findMany.mockResolvedValue([
      { id: 'free', code: 'free', _count: { subscriptions: 0 } },
      { id: 'eco', code: 'eco', _count: { subscriptions: 1 } },
    ]);
    prisma.adminSetting.findUnique.mockResolvedValue({ value: 'free' });
    prisma.subscription.findMany.mockResolvedValue([{ planId: 'eco', userId: 'u1' }]);
    prisma.user.count.mockResolvedValue(5);

    const plans = await service.list();

    expect(plans.find((plan) => plan.id === 'free')?.subscriberCount).toBe(4);
    expect(plans.find((plan) => plan.id === 'eco')?.subscriberCount).toBe(1);
  });

  it('replaces entitlements on update', async () => {
    const { service, prisma, tx } = createService();
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1' });
    tx.plan.findUniqueOrThrow.mockResolvedValue({ id: 'plan-1' });

    await service.update('plan-1', {
      features: [{ feature: 'REVIEWS', enabled: false }],
      limits: [{ feature: 'PHOTO_UPLOAD', limit: null }],
    });

    expect(tx.planFeature.deleteMany).toHaveBeenCalledWith({ where: { planId: 'plan-1' } });
    expect(tx.planFeature.createMany).toHaveBeenCalledWith({
      data: [{ planId: 'plan-1', feature: 'REVIEWS', enabled: false }],
    });
    expect(tx.planLimit.createMany).toHaveBeenCalledWith({
      data: [{ planId: 'plan-1', feature: 'PHOTO_UPLOAD', limit: null }],
    });
  });

  it('stores the allowed link types of a plan', async () => {
    const { service, prisma, tx } = createService();
    prisma.plan.create.mockResolvedValue({ id: 'plan-1' });
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1' });
    tx.plan.findUniqueOrThrow.mockResolvedValue({ id: 'plan-1' });

    await service.create({
      code: 'basic',
      name: 'پایه',
      interval: 'MONTHLY',
      allowedLinkTypes: ['telegram', 'instagram'],
    });
    expect(prisma.plan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ allowedLinkTypes: ['telegram', 'instagram'] }),
      }),
    );

    await service.update('plan-1', { allowedLinkTypes: ['website'] });
    expect(tx.plan.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ allowedLinkTypes: ['website'] }),
      }),
    );
  });

  it('derives the interval price from the monthly base and discounts', async () => {
    const { service, prisma } = createService();
    prisma.plan.create.mockResolvedValue({ id: 'plan-1' });

    await service.create({
      code: 'quarterly',
      name: 'سه‌ماهه',
      interval: 'QUARTERLY',
      monthlyPriceToman: 100_000,
      quarterlyDiscount: 10,
    });

    expect(prisma.plan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          priceToman: 270_000,
          monthlyPriceToman: 100_000,
          quarterlyDiscount: 10,
        }),
      }),
    );
  });

  it('recomputes the price when pricing fields change', async () => {
    const { service, prisma, tx } = createService();
    prisma.plan.findUnique.mockResolvedValue({
      id: 'plan-1',
      interval: 'YEARLY',
      monthlyPriceToman: 100_000,
      quarterlyDiscount: 0,
      semiAnnualDiscount: 0,
      yearlyDiscount: 0,
      payPerUseMarkup: 0,
    });
    tx.plan.findUniqueOrThrow.mockResolvedValue({ id: 'plan-1' });

    await service.update('plan-1', { yearlyDiscount: 20 });

    expect(tx.plan.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ priceToman: 960_000, yearlyDiscount: 20 }),
      }),
    );
  });

  it('rejects updates for missing plans', async () => {
    const { service, prisma } = createService();
    prisma.plan.findUnique.mockResolvedValue(null);

    await expect(service.update('missing', { name: 'تست' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects duplicate plan codes', async () => {
    const { service, prisma } = createService();
    prisma.plan.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.create({ code: 'monthly', name: 'ماهانه', interval: 'MONTHLY' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('prevents deleting plans with subscriptions', async () => {
    const { service, prisma } = createService();
    prisma.plan.findUnique.mockResolvedValue({
      id: 'plan-1',
      _count: { subscriptions: 2 },
    });

    await expect(service.remove('plan-1')).rejects.toBeInstanceOf(ConflictException);
  });
});
