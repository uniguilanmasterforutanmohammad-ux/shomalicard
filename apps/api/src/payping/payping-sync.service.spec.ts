import { BadGatewayException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PayPingSyncService } from './payping-sync.service';

const paidPlan = {
  id: 'plan-1',
  code: 'eco',
  name: 'اکو',
  description: 'طرح اکو',
  interval: 'MONTHLY',
  priceToman: 99_000,
  monthlyPriceToman: 100_000,
  quarterlyDiscount: 10,
  semiAnnualDiscount: 10,
  yearlyDiscount: 15,
  payPerUseMarkup: 0,
  isActive: true,
  allowedLinkTypes: [],
  paypingProductCode: null,
  paypingSyncedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const boostSettings = {
  ladder: { priceToman: 49_000, durationDays: 7 },
  top: { pricePerDayToman: 29_000, maxDays: 30 },
};

function createService() {
  const prisma = {
    plan: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    adminSetting: {
      findUnique: vi.fn().mockResolvedValue({ value: boostSettings }),
    },
    payPingProduct: {
      findUnique: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      upsert: vi.fn().mockResolvedValue({}),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    inquiryService: {
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    $transaction: vi.fn().mockResolvedValue([]),
  };
  const payping = {
    configured: true,
    createProduct: vi.fn().mockResolvedValue({ code: 'pp-created' }),
    updateProduct: vi.fn().mockResolvedValue(undefined),
    listProducts: vi.fn().mockResolvedValue([]),
    deleteProduct: vi.fn().mockResolvedValue(undefined),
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

  it('creates one product per purchasable interval of a paid plan', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findMany.mockResolvedValue([paidPlan]);

    const result = await service.syncAll();

    const planCalls = payping.createProduct.mock.calls
      .map(([payload]) => payload)
      .filter((payload) => payload.title.startsWith('اکو'));
    expect(planCalls).toHaveLength(4);
    expect(planCalls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: 'اکو — یک‌ماهه', amount: 100_000 }),
        expect.objectContaining({ title: 'اکو — سه‌ماهه', amount: 270_000 }),
        expect.objectContaining({ title: 'اکو — شش‌ماهه', amount: 540_000 }),
        expect.objectContaining({ title: 'اکو — یک‌ساله', amount: 1_020_000 }),
      ]),
    );
    expect(prisma.payPingProduct.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { key: 'plan:plan-1:MONTHLY' },
        create: expect.objectContaining({ interval: 'MONTHLY', amountToman: 100_000 }),
      }),
    );
    expect(prisma.plan.update).toHaveBeenCalledWith({
      where: { id: 'plan-1' },
      data: expect.objectContaining({ paypingProductCode: 'pp-created' }),
    });
    expect(result.created).toBe(6);
    expect(result.failed).toBe(0);
  });

  it('updates an existing product instead of creating a new one', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findMany.mockResolvedValue([paidPlan]);
    prisma.payPingProduct.findUnique.mockResolvedValue({
      key: 'plan:plan-1:MONTHLY',
      productCode: 'pp-existing',
    });

    await service.syncAll();

    expect(payping.updateProduct).toHaveBeenCalledWith(
      'pp-existing',
      expect.objectContaining({ title: 'اکو — یک‌ماهه', amount: 100_000 }),
    );
  });

  it('reuses the legacy plan product code for the monthly interval', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findUnique.mockResolvedValue({ ...paidPlan, paypingProductCode: 'pp-legacy' });

    await service.syncOne('plan-1');

    expect(payping.updateProduct).toHaveBeenCalledWith(
      'pp-legacy',
      expect.objectContaining({ title: 'اکو — یک‌ماهه' }),
    );
    expect(payping.createProduct).toHaveBeenCalledTimes(3);
  });

  it('syncs the boost products from the boost settings', async () => {
    const { service, payping } = createService();

    const result = await service.syncBoosts();

    expect(payping.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'افزایش بازدید نردبانی — 7 روزه',
        amount: 49_000,
      }),
    );
    expect(payping.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'صدر جایگاه — روزانه', amount: 29_000 }),
    );
    expect(result.created).toBe(2);
  });

  it('skips free intervals without calling PayPing', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findUnique.mockResolvedValue({
      ...paidPlan,
      priceToman: 0,
      monthlyPriceToman: 0,
      quarterlyDiscount: 0,
      semiAnnualDiscount: 0,
      yearlyDiscount: 0,
    });

    const result = await service.syncOne('plan-1');

    expect(payping.createProduct).not.toHaveBeenCalled();
    expect(result.skipped).toBe(4);
  });

  it('records a failure without aborting the whole sync', async () => {
    const { service, prisma, payping } = createService();
    prisma.plan.findMany.mockResolvedValue([paidPlan]);
    payping.createProduct.mockRejectedValue(new Error('boom'));

    const result = await service.syncAll();

    expect(result.failed).toBe(6);
    expect(result.items[0]).toMatchObject({ action: 'failed', message: 'boom' });
  });

  it('reports needsSync when the stored amount differs from the plan price', async () => {
    const { service, prisma } = createService();
    prisma.plan.findMany.mockResolvedValue([paidPlan]);
    prisma.payPingProduct.findMany.mockResolvedValue([
      {
        key: 'plan:plan-1:MONTHLY',
        productCode: 'pp-old',
        title: 'اکو — یک‌ماهه',
        amountToman: 90_000,
        syncedAt: new Date(),
      },
    ]);

    const status = await service.status();

    const monthly = status.items.find((item) => item.key === 'plan:plan-1:MONTHLY');
    expect(monthly).toMatchObject({ productCode: 'pp-old', needsSync: true });
    const quarterly = status.items.find((item) => item.key === 'plan:plan-1:QUARTERLY');
    expect(quarterly).toMatchObject({ productCode: null, needsSync: true });
  });

  it('refuses to sync when the token is missing', async () => {
    const { service, payping } = createService();
    payping.configured = false;

    await expect(service.syncAll()).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('deletes every PayPing product and clears local mappings', async () => {
    const { service, prisma, payping } = createService();
    payping.listProducts.mockResolvedValue([
      { code: 'p1', title: 'اکو — یک‌ماهه', amount: 99_000 },
      { code: 'p2', title: 'صدر جایگاه — روزانه', amount: 29_000 },
    ]);

    const result = await service.wipeProducts();

    expect(payping.deleteProduct).toHaveBeenCalledWith('p1');
    expect(payping.deleteProduct).toHaveBeenCalledWith('p2');
    expect(result).toMatchObject({ deleted: 2, failed: 0 });
    expect(prisma.payPingProduct.deleteMany).toHaveBeenCalled();
    expect(prisma.plan.updateMany).toHaveBeenCalledWith({
      data: { paypingProductCode: null, paypingSyncedAt: null },
    });
    expect(prisma.inquiryService.updateMany).toHaveBeenCalledWith({
      data: { productCode: null, syncedAt: null },
    });
  });

  it('reports per-product failures without aborting the wipe', async () => {
    const { service, payping } = createService();
    payping.listProducts.mockResolvedValue([
      { code: 'p1', title: 'اکو — یک‌ماهه', amount: 99_000 },
      { code: 'p2', title: 'صدر جایگاه — روزانه', amount: 29_000 },
    ]);
    payping.deleteProduct.mockImplementation((code: string) =>
      code === 'p2' ? Promise.reject(new Error('boom')) : Promise.resolve(),
    );

    const result = await service.wipeProducts();

    expect(result).toMatchObject({ deleted: 1, failed: 1 });
    expect(result.items.find((item) => item.code === 'p2')).toMatchObject({
      ok: false,
      message: 'boom',
    });
  });
});
