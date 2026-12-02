import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvoicesService } from './invoices.service';

const paidPayment = {
  id: 'payment-1',
  userId: 'user-1',
  status: 'PAID',
  purpose: 'PLAN_UPGRADE',
  amountToman: 270_000,
  planId: 'plan-1',
  interval: 'QUARTERLY',
  boostBusinessId: null,
  boostType: null,
  boostDays: null,
  paidAt: new Date('2026-12-02T10:00:00Z'),
  user: { displayName: 'محمد', phone: '09120000000', email: null },
  plan: { name: 'اکو', description: 'طرح اکو' },
};

function createService() {
  const tx = {
    invoice: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'invoice-1', number: 'SC-001001' }),
    },
    payment: { findUnique: vi.fn().mockResolvedValue(paidPayment) },
    business: { findUnique: vi.fn().mockResolvedValue(null) },
    $queryRaw: vi.fn().mockResolvedValue([{ next: 1001n }]),
  };
  const prisma = {
    invoice: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
    payment: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
  };
  const notifications = { notify: vi.fn(), notifyAdmins: vi.fn() };
  return {
    service: new InvoicesService(prisma as never, notifications as never),
    prisma,
    tx,
    notifications,
  };
}

describe('InvoicesService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('issues an invoice with a sequential number and a line item', async () => {
    const { service, tx } = createService();

    const issued = await service.issueForPaymentTx(tx as never, 'payment-1');

    expect(issued).toEqual({ id: 'invoice-1', number: 'SC-001001' });
    expect(tx.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          number: 'SC-001001',
          paymentId: 'payment-1',
          purpose: 'PLAN_UPGRADE',
          totalToman: 270_000,
          buyerName: 'محمد',
          items: {
            create: [
              expect.objectContaining({
                title: 'اکو — دوره سه‌ماهه',
                unitPriceToman: 270_000,
                totalToman: 270_000,
              }),
            ],
          },
        }),
      }),
    );
  });

  it('is idempotent for an already invoiced payment', async () => {
    const { service, tx } = createService();
    tx.invoice.findUnique.mockResolvedValue({ id: 'invoice-9', number: 'SC-000009' });

    const issued = await service.issueForPaymentTx(tx as never, 'payment-1');

    expect(issued).toEqual({ id: 'invoice-9', number: 'SC-000009' });
    expect(tx.invoice.create).not.toHaveBeenCalled();
  });

  it('does nothing for a payment that is not paid', async () => {
    const { service, tx } = createService();
    tx.payment.findUnique.mockResolvedValue({ ...paidPayment, status: 'PENDING' });

    const issued = await service.issueForPaymentTx(tx as never, 'payment-1');

    expect(issued).toBeNull();
    expect(tx.invoice.create).not.toHaveBeenCalled();
  });

  it('backfills invoices for paid payments without one', async () => {
    const { service, prisma } = createService();
    prisma.payment.findMany.mockResolvedValue([{ id: 'payment-1' }, { id: 'payment-2' }]);

    const result = await service.backfill();

    expect(result).toEqual({ scanned: 2, created: 2 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('throws a Persian not-found error for a missing invoice', async () => {
    const { service, prisma } = createService();
    prisma.invoice.findFirst.mockResolvedValue(null);

    await expect(service.getForUser('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});
