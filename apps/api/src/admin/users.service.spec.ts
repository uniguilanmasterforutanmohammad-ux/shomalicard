import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service';

const now = new Date('2026-12-02T10:00:00Z');

function createService() {
  const prisma = {
    user: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      groupBy: vi.fn().mockResolvedValue([]),
      findMany: vi.fn().mockResolvedValue([]),
      aggregate: vi.fn().mockResolvedValue({ _sum: { amountToman: 270_000 } }),
      count: vi.fn().mockResolvedValue(2),
    },
    business: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
    businessBoost: { count: vi.fn().mockResolvedValue(0) },
    subscription: { findMany: vi.fn().mockResolvedValue([]) },
    invoice: { findMany: vi.fn().mockResolvedValue([]) },
    ticket: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
    review: { findMany: vi.fn().mockResolvedValue([]) },
    chatConversation: { findUnique: vi.fn().mockResolvedValue(null) },
    usageRecord: { groupBy: vi.fn().mockResolvedValue([]) },
    refreshSession: {
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    notification: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
    verificationRequest: { findMany: vi.fn().mockResolvedValue([]) },
    inquiryResult: { findMany: vi.fn().mockResolvedValue([]) },
    assetInquiry: { findMany: vi.fn().mockResolvedValue([]) },
    wallet: { findUnique: vi.fn().mockResolvedValue(null) },
    walletTransaction: { findMany: vi.fn().mockResolvedValue([]) },
    userPhone: { findMany: vi.fn().mockResolvedValue([]) },
    userBankCard: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn((callback: (tx: unknown) => unknown) => callback(prisma)),
  };
  const notifications = { notify: vi.fn(), notifyAdmins: vi.fn() };
  return {
    service: new UsersService(prisma as never, notifications as never),
    prisma,
    notifications,
  };
}

describe('UsersService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  it('lists accounts with counts, current subscription and total paid', async () => {
    const { service, prisma } = createService();
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'user-1',
        displayName: 'محمد',
        phone: '09120000000',
        email: null,
        role: 'USER',
        isActive: true,
        phoneVerifiedAt: null,
        emailVerifiedAt: null,
        createdAt: now,
        updatedAt: now,
        _count: { businesses: 2, payments: 3, invoices: 1, tickets: 1 },
        subscriptions: [
          {
            id: 'sub-1',
            status: 'ACTIVE',
            interval: 'MONTHLY',
            currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
            plan: { id: 'plan-1', code: 'eco', name: 'اکو' },
          },
        ],
      },
    ]);
    prisma.payment.groupBy.mockResolvedValue([{ userId: 'user-1', _sum: { amountToman: 99_000 } }]);

    const result = await service.list({ page: 1, pageSize: 20 });

    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: 'user-1',
      counts: { businesses: 2, payments: 3, invoices: 1, tickets: 1 },
      totalPaidToman: 99_000,
      subscriptionActive: true,
    });
  });

  it('returns a full profile with stats and related records', async () => {
    const { service, prisma } = createService();
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      displayName: 'محمد',
      phone: '09120000000',
      email: 'user@example.com',
      role: 'USER',
      isActive: true,
      phoneVerifiedAt: null,
      emailVerifiedAt: null,
      createdAt: now,
      updatedAt: now,
      _count: {
        businesses: 1,
        subscriptions: 1,
        reviews: 0,
        tickets: 0,
        payments: 2,
        invoices: 1,
        notifications: 0,
        usageRecords: 0,
        refreshSessions: 0,
        assetInquiries: 0,
      },
    });

    const result = await service.detail('user-1');

    expect(result.user.id).toBe('user-1');
    expect(result.stats).toMatchObject({
      businesses: 1,
      payments: 2,
      paidPayments: 2,
      totalPaidToman: 270_000,
    });
  });

  it('rejects a missing account', async () => {
    const { service, prisma } = createService();
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.detail('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents an admin from restricting their own account', async () => {
    const { service, prisma } = createService();
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-1', role: 'ADMIN', isActive: true });

    await expect(service.update('admin-1', { isActive: false }, 'admin-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('keeps at least one active admin', async () => {
    const { service, prisma } = createService();
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-1', role: 'ADMIN', isActive: true });
    prisma.user.count.mockResolvedValue(1);

    await expect(service.update('admin-1', { role: 'USER' }, 'other-admin')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('revokes sessions when deactivating an account', async () => {
    const { service, prisma } = createService();
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', role: 'USER', isActive: true });
    prisma.user.update.mockResolvedValue({ id: 'user-1', isActive: false });

    await service.update('user-1', { isActive: false }, 'admin-1');

    expect(prisma.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', revokedAt: null },
      data: { revokedAt: now },
    });
  });
});
