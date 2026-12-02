import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPeriod, SubscriptionsService } from './subscriptions.service';

function createService() {
  const tx = {
    subscription: { updateMany: vi.fn(), create: vi.fn() },
  };
  const prisma = {
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    plan: { findUnique: vi.fn() },
    subscription: { findFirst: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  };
  const notifications = { notify: vi.fn(), notifyAdmins: vi.fn() };
  return {
    service: new SubscriptionsService(prisma as never, notifications as never),
    prisma,
    tx,
    notifications,
  };
}

describe('SubscriptionsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computes plan periods', () => {
    const start = new Date('2026-01-15T00:00:00.000Z');
    expect(addPeriod(start, 'MONTHLY').getUTCMonth()).toBe(1);
    expect(addPeriod(start, 'QUARTERLY').getUTCMonth()).toBe(3);
    expect(addPeriod(start, 'SEMIANNUAL').getUTCMonth()).toBe(6);
    expect(addPeriod(start, 'YEARLY').getUTCFullYear()).toBe(2027);
    expect(addPeriod(start, 'PAYG').getUTCDate()).toBe(14);
  });

  it('expires old account subscriptions and creates a new one', async () => {
    const { service, prisma, tx } = createService();
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1', interval: 'MONTHLY' });
    tx.subscription.create.mockResolvedValue({ id: 'sub-new' });

    const start = new Date('2026-01-01T00:00:00.000Z');
    const end = new Date('2026-02-01T00:00:00.000Z');
    await service.assign('user-1', {
      planId: 'plan-1',
      currentPeriodStart: start.toISOString(),
      currentPeriodEnd: end.toISOString(),
    });

    expect(tx.subscription.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', status: { in: ['ACTIVE', 'TRIALING', 'CANCELED'] } },
      data: { status: 'EXPIRED' },
    });
    expect(tx.subscription.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          planId: 'plan-1',
          status: 'ACTIVE',
          currentPeriodStart: start,
          currentPeriodEnd: end,
        }),
      }),
    );
  });

  it('rejects subscriptions for missing accounts', async () => {
    const { service, prisma } = createService();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1', interval: 'MONTHLY' });

    await expect(service.assign('missing', { planId: 'plan-1' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('cancels the active account subscription at period end', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-1' });
    prisma.subscription.update.mockResolvedValue({ id: 'sub-1', status: 'CANCELED' });

    await service.cancel('user-1');

    expect(prisma.subscription.update).toHaveBeenCalledWith({
      where: { id: 'sub-1' },
      data: { status: 'CANCELED', cancelAtPeriodEnd: true },
      include: expect.any(Object),
    });
  });

  it('rejects cancellation when no active subscription exists', async () => {
    const { service, prisma } = createService();
    prisma.subscription.findFirst.mockResolvedValue(null);

    await expect(service.cancel('user-1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
