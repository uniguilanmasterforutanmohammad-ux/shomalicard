import { BadGatewayException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PayPingSyncService } from './payping-sync.service';

const paidPlan = {
  id: 'plan-1',
  code: 'plus',
  name: 'پلاس',
  description: 'طرح پلاس',
  interval: 'MONTHLY',
  priceToman: 150_000,
  monthlyPriceToman: 150_000,
  quarterlyDiscount: 0,
  semiAnnualDiscount: 0,
  yearlyDiscount: 0,
  payPerUseMarkup: 0,
  isActive: true,
  allowedLinkTypes: [],
  paypingProductCode: null,
  paypingSyncedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function createService() {
  const prisma = {
    plan: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
  const payping = {
    configured: true,
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
  };
  return {
    service: new PayPingSyncService(prisma as never, payping as never),
    prisma,
    payping,
  };
}

describe('PayPingSyncService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a PayPing product for a paid plan and stores its code', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findMany.mockResolvedValue([paidPlan]);
    payping.createProduct.mockResolvedValue({ code: 'pp-123' });
    prisma.plan.update.mockResolvedValue({});

    const result = await service.syncAll();

    expect(payping.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'پلاس', amount: 150_000 }),
    );
    expect(prisma.plan.update).toHaveBeenCalledWith({
      where: { id: 'plan-1' },
      data: expect.objectContaining({ paypingProductCode: 'pp-123' }),
    });
    expect(result.created).toBe(1);
    expect(result.failed).toBe(0);
  });

  it('updates an existing PayPing product instead of creating a new one', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findMany.mockResolvedValue([
      { ...paidPlan, paypingProductCode: 'pp-existing' },
    ]);
    payping.updateProduct.mockResolvedValue(undefined);
    prisma.plan.update.mockResolvedValue({});

    const result = await service.syncAll();

    expect(payping.updateProduct).toHaveBeenCalledWith(
      'pp-existing',
      expect.objectContaining({ amount: 150_000 }),
    );
    expect(payping.createProduct).not.toHaveBeenCalled();
    expect(result.updated).toBe(1);
  });

  it('skips free plans without calling PayPing', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findMany.mockResolvedValue([{ ...paidPlan, priceToman: 0 }]);

    const result = await service.syncAll();

    expect(payping.createProduct).not.toHaveBeenCalled();
    expect(payping.updateProduct).not.toHaveBeenCalled();
    expect(result.skipped).toBe(1);
  });

  it('records a failure without aborting the whole sync', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findMany.mockResolvedValue([paidPlan]);
    payping.createProduct.mockRejectedValue(new Error('boom'));

    const result = await service.syncAll();

    expect(result.failed).toBe(1);
    expect(result.items[0]).toMatchObject({ action: 'failed', message: 'boom' });
  });

  it('refuses to sync when the token is missing', async () => {
    const { service, payping } = createService();
    payping.configured = false;

    await expect(service.syncAll()).rejects.toBeInstanceOf(BadGatewayException);
  });
});
