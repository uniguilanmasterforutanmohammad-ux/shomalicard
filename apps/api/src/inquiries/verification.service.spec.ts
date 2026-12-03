import { describe, expect, it, vi } from 'vitest';
import { VerificationService } from './verification.service';

const sharedFields = [
  { key: 'nationalCode', label: 'کد ملی', type: 'nationalId', required: true },
  { key: 'mobile', label: 'شماره موبایل', type: 'mobile', required: true },
  { key: 'birthDate', label: 'تاریخ تولد', type: 'date', required: true },
];

function buildRequest() {
  const service = (id: string, title: string) => ({
    id,
    provider: 'API_IR',
    code: title,
    title,
    description: null,
    fields: sharedFields,
    priceToman: 1000,
    isActive: true,
    productCode: null,
    syncedAt: null,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return {
    id: 'req-1',
    userId: 'user-1',
    type: 'WHITE_TICK',
    status: 'DRAFT',
    totalToman: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    steps: [
      {
        id: 'step-1',
        sortOrder: 0,
        status: 'PENDING',
        input: null,
        result: null,
        error: null,
        priceToman: 1000,
        startedAt: null,
        completedAt: null,
        inquiryService: service('svc-1', 'استعلام اول'),
      },
      {
        id: 'step-2',
        sortOrder: 1,
        status: 'PENDING',
        input: null,
        result: null,
        error: null,
        priceToman: 1000,
        startedAt: null,
        completedAt: null,
        inquiryService: service('svc-2', 'استعلام دوم'),
      },
    ],
  };
}

function createService() {
  const prisma = {
    verificationRequest: {
      findFirst: vi.fn().mockResolvedValue(buildRequest()),
      update: vi.fn().mockResolvedValue({}),
    },
    verificationRequestStep: {
      update: vi.fn().mockResolvedValue({}),
    },
    user: {
      findUnique: vi.fn().mockResolvedValue({ phone: '09121234567' }),
    },
    $transaction: vi.fn().mockResolvedValue([]),
  };
  const service = new VerificationService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  vi.spyOn(service, 'getMine').mockResolvedValue({} as never);
  return { service, prisma };
}

describe('VerificationService.submitInput', () => {
  it('stores the deduplicated form on every step and locks the account mobile', async () => {
    const { service, prisma } = createService();

    await service.submitInput('user-1', 'req-1', {
      nationalCode: '0012345678',
      mobile: '09999999999',
      birthDate: '1370/1/1',
    });

    expect(prisma.verificationRequestStep.update).toHaveBeenCalledTimes(2);
    for (const call of prisma.verificationRequestStep.update.mock.calls) {
      expect(call[0].data.input).toMatchObject({
        nationalCode: '0012345678',
        mobile: '09121234567',
        birthDate: '1370/1/1',
      });
    }
    expect(prisma.verificationRequest.update).toHaveBeenCalledWith({
      where: { id: 'req-1' },
      data: { status: 'AWAITING_PAYMENT', totalToman: 2000 },
    });
  });

  it('rejects an incomplete merged form', async () => {
    const { service, prisma } = createService();

    await expect(
      service.submitInput('user-1', 'req-1', { nationalCode: '0012345678' }),
    ).rejects.toThrow();
    expect(prisma.verificationRequestStep.update).not.toHaveBeenCalled();
  });
});
