import { describe, expect, it, vi } from 'vitest';
import { VerificationService } from './verification.service';

const sharedFields = [
  { key: 'nationalCode', label: 'کد ملی', type: 'nationalId', required: true },
  { key: 'mobile', label: 'شماره موبایل', type: 'mobile', required: true },
  { key: 'birthDate', label: 'تاریخ تولد', type: 'date', required: true },
];

const zohalFields = [
  { key: 'national_code', label: 'کد ملی', type: 'nationalId', required: true },
  { key: 'mobile', label: 'شماره موبایل', type: 'mobile', required: true },
  { key: 'birth_date', label: 'تاریخ تولد', type: 'date', required: true },
];

function buildRequest() {
  const service = (id: string, title: string, fields = sharedFields) => ({
    id,
    provider: 'API_IR',
    code: title,
    title,
    description: null,
    fields,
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
    maxRetries: 5,
    attemptCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    steps: [
      {
        id: 'step-1',
        sortOrder: 0,
        status: 'PENDING',
        failureKind: null as 'TECHNICAL' | 'REJECTED' | null,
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
        failureKind: null as 'TECHNICAL' | 'REJECTED' | null,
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

function createService(request = buildRequest()) {
  const prisma = {
    verificationRequest: {
      findFirst: vi.fn().mockResolvedValue(request),
      findMany: vi.fn().mockResolvedValue([]),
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
  const payments = {
    checkoutVerification: vi.fn().mockResolvedValue({ gatewayUrl: 'https://pay' }),
  };
  const service = new VerificationService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    payments as never,
  );
  vi.spyOn(service, 'getMine').mockResolvedValue({} as never);
  return { service, prisma, payments };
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

  it('maps one deduplicated value to provider-specific keys', async () => {
    const request = buildRequest();
    request.steps[1].inquiryService = {
      ...request.steps[1].inquiryService,
      fields: zohalFields,
    };
    const { service, prisma } = createService(request);

    await service.submitInput('user-1', 'req-1', {
      nationalCode: '0012345678',
      mobile: '09999999999',
      birthDate: '1370/1/1',
    });

    const zohalCall = prisma.verificationRequestStep.update.mock.calls.find(
      ([call]) => call.where.id === 'step-2',
    );
    expect(zohalCall?.[0].data.input).toMatchObject({
      national_code: '0012345678',
      mobile: '09121234567',
      birth_date: '1370/1/1',
    });
  });

  it('retries technical failures without charging again', async () => {
    const request = buildRequest();
    request.status = 'FAILED';
    request.steps[0].status = 'FAILED';
    request.steps[0].failureKind = 'TECHNICAL';
    const { service, payments } = createService(request);
    const process = vi.spyOn(service, 'processRequest').mockResolvedValue(undefined);

    const result = await service.retry('user-1', 'req-1');

    expect(result).toEqual({ applied: true });
    expect(process).toHaveBeenCalledWith('req-1');
    expect(payments.checkoutVerification).not.toHaveBeenCalled();
  });

  it('blocks retries once the configured retry limit is reached', async () => {
    const request = buildRequest();
    request.status = 'FAILED';
    request.attemptCount = 6;
    request.maxRetries = 5;
    request.steps[0].status = 'FAILED';
    request.steps[0].failureKind = 'TECHNICAL';
    const { service, payments } = createService(request);
    const process = vi.spyOn(service, 'processRequest').mockResolvedValue(undefined);

    await expect(service.retry('user-1', 'req-1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'VERIFICATION_RETRY_LIMIT_REACHED' }),
    });
    expect(process).not.toHaveBeenCalled();
    expect(payments.checkoutVerification).not.toHaveBeenCalled();
  });

  it('charges again when the provider rejected the submitted data', async () => {
    const request = buildRequest();
    request.status = 'FAILED';
    request.steps[0].status = 'FAILED';
    request.steps[0].failureKind = 'REJECTED';
    const { service, payments } = createService(request);

    await service.retry('user-1', 'req-1');

    expect(payments.checkoutVerification).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'req-1', amountToman: 2000 }),
    );
  });

  it('blocks paying a stale draft when a partially successful request exists', async () => {
    const { service, prisma, payments } = createService();
    prisma.verificationRequest.findMany.mockResolvedValue([
      {
        id: 'better-request',
        status: 'FAILED',
        createdAt: new Date('2026-01-01'),
        steps: [
          { status: 'COMPLETED', priceToman: 1000, input: { nationalCode: '1' } },
          { status: 'FAILED', priceToman: 1000, input: { nationalCode: '1' } },
        ],
      },
    ]);

    await expect(service.checkout('user-1', 'req-1')).rejects.toThrow();
    expect(payments.checkoutVerification).not.toHaveBeenCalled();
  });
});

function createStartService(existing: unknown[]) {
  const prisma = {
    verificationRequest: {
      findMany: vi.fn().mockResolvedValue(existing),
      create: vi.fn().mockResolvedValue({ id: 'new-request' }),
    },
    verificationConfig: {
      findUnique: vi.fn().mockResolvedValue({
        isActive: true,
        steps: [
          {
            inquiryServiceId: 'svc-1',
            inquiryService: { isActive: true, priceToman: 1000 },
          },
        ],
      }),
    },
  };
  const service = new VerificationService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  const getMine = vi.spyOn(service, 'getMine').mockResolvedValue({} as never);
  return { service, prisma, getMine };
}

describe('VerificationService.start', () => {
  it('resumes the partially successful request instead of starting over', async () => {
    const failed = {
      id: 'failed-request',
      status: 'FAILED',
      createdAt: new Date('2026-01-01'),
      steps: [
        { status: 'COMPLETED', priceToman: 1000, input: { nationalCode: '1' } },
        { status: 'FAILED', priceToman: 1500, input: { nationalCode: '1' } },
      ],
    };
    const emptyDraft = {
      id: 'empty-draft',
      status: 'DRAFT',
      createdAt: new Date('2026-01-02'),
      steps: [
        { status: 'PENDING', priceToman: 1000, input: null },
        { status: 'PENDING', priceToman: 1500, input: null },
      ],
    };
    const { service, prisma, getMine } = createStartService([emptyDraft, failed]);

    await service.start('user-1', 'WHITE_TICK');

    expect(getMine).toHaveBeenCalledWith('user-1', 'failed-request');
    expect(prisma.verificationRequest.create).not.toHaveBeenCalled();
  });

  it('returns a completed request without charging again', async () => {
    const completed = {
      id: 'completed-request',
      status: 'COMPLETED',
      createdAt: new Date('2026-01-01'),
      steps: [],
    };
    const { service, prisma, getMine } = createStartService([completed]);

    await service.start('user-1', 'WHITE_TICK');

    expect(getMine).toHaveBeenCalledWith('user-1', 'completed-request');
    expect(prisma.verificationRequest.create).not.toHaveBeenCalled();
  });

  it('creates a request only when the user has no previous one', async () => {
    const { service, prisma, getMine } = createStartService([]);

    await service.start('user-1', 'WHITE_TICK');

    expect(prisma.verificationRequest.create).toHaveBeenCalledTimes(1);
    expect(getMine).toHaveBeenCalledWith('user-1', 'new-request');
  });
});

describe('VerificationService.failStaleProcessing', () => {
  function createSweepService(requests: unknown[]) {
    const prisma = {
      verificationRequest: {
        findMany: vi.fn().mockResolvedValue(requests),
        update: vi.fn().mockResolvedValue({}),
      },
      verificationRequestStep: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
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
    return { service, prisma };
  }

  it('fails a request whose active step exceeded the timeout', async () => {
    const old = new Date(Date.now() - 10 * 60 * 1000);
    const { service, prisma } = createSweepService([
      {
        id: 'stuck',
        status: 'PROCESSING',
        updatedAt: old,
        steps: [{ id: 's1', status: 'PROCESSING', startedAt: old }],
      },
    ]);

    const failed = await service.failStaleProcessing(180);

    expect(failed).toBe(1);
    expect(prisma.verificationRequestStep.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { requestId: 'stuck', status: 'PROCESSING' },
        data: expect.objectContaining({ status: 'FAILED', failureKind: 'TECHNICAL' }),
      }),
    );
    expect(prisma.verificationRequest.update).toHaveBeenCalledWith({
      where: { id: 'stuck' },
      data: { status: 'FAILED' },
    });
  });

  it('leaves a request that is still within the timeout untouched', async () => {
    const recent = new Date();
    const { service, prisma } = createSweepService([
      {
        id: 'running',
        status: 'PROCESSING',
        updatedAt: recent,
        steps: [{ id: 's1', status: 'PROCESSING', startedAt: recent }],
      },
    ]);

    const failed = await service.failStaleProcessing(180);

    expect(failed).toBe(0);
    expect(prisma.verificationRequest.update).not.toHaveBeenCalled();
  });

  it('completes a request whose steps all finished before the crash', async () => {
    const old = new Date(Date.now() - 10 * 60 * 1000);
    const { service, prisma } = createSweepService([
      {
        id: 'almost',
        status: 'PROCESSING',
        updatedAt: old,
        steps: [{ id: 's1', status: 'COMPLETED', startedAt: old }],
      },
    ]);

    const failed = await service.failStaleProcessing(180);

    expect(failed).toBe(0);
    expect(prisma.verificationRequest.update).toHaveBeenCalledWith({
      where: { id: 'almost' },
      data: { status: 'COMPLETED' },
    });
  });
});

describe('VerificationService.processRequest', () => {
  it('logs each inquiry attempt with its provider response', async () => {
    const fields = [
      { key: 'national_code', label: 'کد ملی', type: 'nationalId', required: true },
      { key: 'birth_date', label: 'تاریخ تولد', type: 'date', required: true },
      {
        key: 'gender',
        label: 'جنسیت',
        type: 'select',
        required: true,
        options: [
          { value: 'male', label: 'مرد', providerValue: true },
          { value: 'female', label: 'زن', providerValue: false },
        ],
      },
    ];
    const step = {
      id: 'step-1',
      sortOrder: 0,
      status: 'PENDING',
      failureKind: null,
      input: { national_code: '2270029542', birth_date: '1369/10/17', gender: 'female' },
      result: null,
      error: null,
      priceToman: 1000,
      startedAt: null,
      completedAt: null,
      inquiryService: {
        id: 'svc-1',
        provider: 'ZOHAL',
        code: '/api/v0/services/inquiry/national_identity_inquiry',
        title: 'استعلام کد ملی (زحل)',
        description: null,
        fields,
        priceToman: 1000,
        isActive: true,
        productCode: null,
        syncedAt: null,
        sortOrder: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
    const request = {
      id: 'req-1',
      userId: 'user-1',
      type: 'WHITE_TICK',
      status: 'PAID',
      totalToman: 1000,
      maxRetries: 5,
      attemptCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      steps: [step],
    };
    const prisma = {
      verificationRequest: {
        findUnique: vi.fn().mockResolvedValue(request),
        update: vi.fn().mockResolvedValue({}),
      },
      verificationRequestStep: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn().mockResolvedValue({}),
      },
      inquiryResult: {
        upsert: vi.fn().mockResolvedValue({}),
        create: vi.fn(),
      },
      $transaction: vi.fn().mockResolvedValue([]),
    };
    const provider = {
      call: vi.fn().mockResolvedValue({
        ok: true,
        data: { response_body: { data: { matched: true } } },
        status: 200,
      }),
    };
    const notifications = { notify: vi.fn().mockResolvedValue(undefined) };
    const service = new VerificationService(
      prisma as never,
      provider as never,
      {} as never,
      notifications as never,
      {} as never,
    );

    await service.processRequest('req-1');

    expect(provider.call).toHaveBeenCalledWith(
      'ZOHAL',
      '/api/v0/services/inquiry/national_identity_inquiry',
      expect.objectContaining({ gender: false }),
    );
    expect(prisma.inquiryResult.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          requestStepId: 'step-1',
          attempt: 1,
          success: true,
        }),
      }),
    );
    expect(prisma.inquiryResult.upsert).not.toHaveBeenCalled();
    expect(prisma.verificationRequest.update).toHaveBeenLastCalledWith({
      where: { id: 'req-1' },
      data: { status: 'COMPLETED' },
    });
  });
});
