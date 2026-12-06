import { BadGatewayException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentsService } from './payments.service';

const paymentId = '937ad697-97f4-4612-8909-1eb2c54869b2';

function configOf(values: Record<string, string | undefined>) {
  return {
    get: vi.fn((key: string, fallback?: string) => values[key] ?? fallback),
  };
}

function createService(overrides: Record<string, string | undefined> = {}) {
  const payment = {
    id: paymentId,
    userId: 'user-1',
    purpose: 'PLAN_UPGRADE',
    status: 'PENDING',
    amountToman: 282_150,
    clientRefId: 'client-ref-1',
    returnPath: '/dashboard',
    planId: 'plan-1',
    interval: 'QUARTERLY',
    boostBusinessId: null,
    boostType: null,
    boostDays: null,
    paymentCode: null,
    gatewayUrl: null,
    paidAt: null,
    failureReason: null,
    createdAt: new Date('2026-12-02T10:00:00Z'),
  };

  const prisma = {
    payment: {
      create: vi.fn().mockResolvedValue(payment),
      update: vi.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ ...payment, ...data }),
      ),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findFirst: vi.fn().mockResolvedValue(payment),
      findUnique: vi.fn().mockResolvedValue(payment),
    },
    user: {
      findUnique: vi.fn().mockResolvedValue({
        phone: '09120000000',
        email: null,
        displayName: 'محمد',
      }),
    },
    $transaction: vi.fn(),
  };
  const payping = { configured: true, createPayment: vi.fn() };
  const billing = {
    prepareUpgrade: vi.fn().mockResolvedValue({
      plan: { id: 'plan-1', name: 'اکو' },
      priceToman: 282_150,
    }),
  };
  const boosts = {};
  const invoices = {};
  const wallet = {
    settings: vi.fn().mockResolvedValue({ enabled: false, minTopupToman: 0, maxBalanceToman: 0 }),
    balance: vi.fn().mockResolvedValue(0),
  };
  const config = configOf({
    NODE_ENV: 'development',
    WEB_ORIGIN: 'http://localhost:8080',
    PAYMENT_PROVIDER: 'fake',
    ...overrides,
  });

  const service = new PaymentsService(
    prisma as never,
    payping as never,
    billing as never,
    boosts as never,
    invoices as never,
    { notify: vi.fn(), notifyAdmins: vi.fn() } as never,
    { processRequest: vi.fn() } as never,
    { processInquiry: vi.fn() } as never,
    wallet as never,
    config as never,
  );
  return { service, prisma, payping, billing };
}

describe('PaymentsService fake gateway', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a local mock gateway URL without calling PayPing', async () => {
    const { service, prisma, payping } = createService();

    const result = await service.checkoutPlanUpgrade('user-1', {
      planId: 'plan-1',
      interval: 'QUARTERLY',
    });

    expect(payping.createPayment).not.toHaveBeenCalled();
    expect(prisma.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: paymentId },
        data: expect.objectContaining({
          gatewayUrl: `http://localhost:8080/pay/fake/${paymentId}`,
        }),
      }),
    );
    expect(result).toMatchObject({
      applied: false,
      paymentId,
      gatewayUrl: `http://localhost:8080/pay/fake/${paymentId}`,
      amountToman: 282_150,
    });
  });

  it('never uses the fake gateway in production', async () => {
    const { service, payping } = createService({
      NODE_ENV: 'production',
      PAYMENT_PROVIDER: 'fake',
    });
    payping.configured = false;

    await expect(
      service.checkoutPlanUpgrade('user-1', { planId: 'plan-1', interval: 'QUARTERLY' }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('rejects fake confirmation when the provider is PayPing', async () => {
    const { service } = createService({ PAYMENT_PROVIDER: 'payping' });

    await expect(service.confirmFakePayment('user-1', paymentId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('marks a pending fake payment as failed on cancel', async () => {
    const { service, prisma } = createService();

    const result = await service.cancelFakePayment('user-1', paymentId);

    expect(prisma.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: paymentId, status: 'PENDING' },
        data: expect.objectContaining({ status: 'FAILED' }),
      }),
    );
    expect(result.redirectUrl).toContain('payment=failed');
  });
});
