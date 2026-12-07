import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { Prisma, type InquiryService, type VerificationType } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { PayPingClient, isMissingProductError } from '../payping/payping.client';
import {
  fieldSemantic,
  parseFields,
  providerValueFor,
  validateInquiryInput,
  type InquiryField,
} from './inquiry-fields';
import { InquiryProviderClient } from './inquiry-provider.client';
import type { UpdateInquiryServiceDto, UpdateVerificationConfigDto } from './dto/verification.dto';

const TYPE_LABELS: Record<VerificationType, string> = {
  WHITE_TICK: 'تیک سفید',
  BLUE_TICK: 'تیک آبی',
};

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: InquiryProviderClient,
    private readonly payping: PayPingClient,
    private readonly notifications: NotificationsService,
    @Inject(forwardRef(() => PaymentsService))
    private readonly payments: PaymentsService,
  ) {}

  async catalog() {
    const [services, configs] = await Promise.all([
      this.prisma.inquiryService.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
      }),
      this.prisma.verificationConfig.findMany({
        where: { isActive: true },
        include: {
          steps: {
            orderBy: { sortOrder: 'asc' },
            include: { inquiryService: true },
          },
        },
      }),
    ]);

    return {
      services: services.map((service) => this.presentService(service)),
      configs: configs.map((config) => ({
        type: config.type,
        title: config.title,
        description: config.description,
        maxRetries: config.maxRetries,
        steps: config.steps.map((step) => ({
          sortOrder: step.sortOrder,
          service: this.presentService(step.inquiryService),
        })),
      })),
    };
  }

  async start(userId: string, type: VerificationType) {
    const resume = await this.findResumeTarget(userId, type);
    if (resume) return this.getMine(userId, resume.id);

    const config = await this.prisma.verificationConfig.findUnique({
      where: { type },
      include: {
        steps: { orderBy: { sortOrder: 'asc' }, include: { inquiryService: true } },
      },
    });
    if (!config || !config.isActive || config.steps.length === 0) {
      throw new BadRequestException({
        code: 'VERIFICATION_NOT_CONFIGURED',
        message: 'این نوع احراز هویت هنوز توسط مدیر پیکربندی نشده است.',
      });
    }

    const activeSteps = config.steps.filter((step) => step.inquiryService.isActive);
    if (activeSteps.length === 0) {
      throw new BadRequestException({
        code: 'VERIFICATION_NOT_CONFIGURED',
        message: 'استعلام فعالی برای این نوع احراز هویت وجود ندارد.',
      });
    }

    const request = await this.prisma.verificationRequest.create({
      data: {
        userId,
        type,
        status: 'DRAFT',
        maxRetries: config.maxRetries,
        steps: {
          create: activeSteps.map((step, index) => ({
            inquiryServiceId: step.inquiryServiceId,
            sortOrder: index,
            priceToman: step.inquiryService.priceToman,
          })),
        },
      },
    });
    return this.getMine(userId, request.id);
  }

  async submitStep(
    userId: string,
    requestId: string,
    stepId: string,
    input: Record<string, unknown>,
  ) {
    const request = await this.requireOwned(userId, requestId);
    if (request.status !== 'DRAFT') {
      throw new ConflictException({
        code: 'VERIFICATION_LOCKED',
        message: 'این درخواست دیگر قابل ویرایش نیست.',
      });
    }
    const step = request.steps.find((item) => item.id === stepId);
    if (!step) {
      throw new NotFoundException({ code: 'STEP_NOT_FOUND', message: 'مرحله پیدا نشد.' });
    }

    const fields = parseFields(step.inquiryService.fields);
    const clean = validateInquiryInput(fields, input);

    await this.prisma.verificationRequestStep.update({
      where: { id: step.id },
      data: { input: clean as Prisma.InputJsonValue },
    });

    const refreshed = await this.requireOwned(userId, requestId);
    const complete = refreshed.steps.every((item) => item.input !== null);
    if (complete) {
      const totalToman = refreshed.steps.reduce((sum, item) => sum + item.priceToman, 0);
      await this.prisma.verificationRequest.update({
        where: { id: requestId },
        data: { status: 'AWAITING_PAYMENT', totalToman },
      });
    }
    return this.getMine(userId, requestId);
  }

  /**
   * Stores the whole verification form in one call. Steps often ask for the
   * same values (national code, mobile, birth date), so the form is merged and
   * deduplicated by field key before being fanned out to each step.
   */
  async submitInput(userId: string, requestId: string, input: Record<string, unknown>) {
    const request = await this.requireOwned(userId, requestId);
    if (request.status !== 'DRAFT') {
      throw new ConflictException({
        code: 'VERIFICATION_LOCKED',
        message: 'این درخواست دیگر قابل ویرایش نیست.',
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true },
    });

    const stepFields = request.steps.map((step) => ({
      step,
      fields: parseFields(step.inquiryService.fields),
    }));

    const values = new Map<string, unknown>();
    for (const { fields } of stepFields) {
      for (const field of fields) {
        if (input[field.key] !== undefined) values.set(fieldSemantic(field), input[field.key]);
      }
    }
    if (user?.phone) values.set('mobile', user.phone);

    const union: ReturnType<typeof parseFields> = [];
    const unionInput: Record<string, unknown> = {};
    const seen = new Set<string>();
    for (const { fields } of stepFields) {
      for (const field of fields) {
        const semantic = fieldSemantic(field);
        if (seen.has(semantic)) continue;
        seen.add(semantic);
        union.push(field);
        const value = values.get(semantic);
        if (value !== undefined) unionInput[field.key] = value;
      }
    }
    validateInquiryInput(union, unionInput);

    const updates = stepFields.map(({ step, fields }) => {
      const subset: Record<string, unknown> = {};
      for (const field of fields) {
        const value = values.get(fieldSemantic(field));
        if (value !== undefined) subset[field.key] = value;
      }
      const clean = validateInquiryInput(fields, subset);
      return this.prisma.verificationRequestStep.update({
        where: { id: step.id },
        data: { input: clean as Prisma.InputJsonValue },
      });
    });

    const totalToman = request.steps.reduce((sum, step) => sum + step.priceToman, 0);
    await this.prisma.$transaction([
      ...updates,
      this.prisma.verificationRequest.update({
        where: { id: requestId },
        data: { status: 'AWAITING_PAYMENT', totalToman },
      }),
    ]);

    return this.getMine(userId, requestId);
  }

  async checkout(userId: string, requestId: string, useWallet?: boolean) {
    const request = await this.requireOwned(userId, requestId);
    if (request.status === 'DRAFT' || request.status === 'AWAITING_PAYMENT') {
      const resume = await this.findResumeTarget(userId, request.type);
      if (resume && resume.id !== request.id) {
        throw new ConflictException({
          code: 'VERIFICATION_RESUME_REQUIRED',
          message:
            'شما یک درخواست نیمه‌تمام دارید؛ لطفاً همان را ادامه دهید تا فقط هزینه استعلام‌های باقی‌مانده دریافت شود.',
          requestId: resume.id,
        });
      }
    }
    if (request.status === 'COMPLETED' || request.status === 'PROCESSING') {
      throw new ConflictException({
        code: 'VERIFICATION_ALREADY_PROCESSING',
        message: 'این درخواست در حال انجام است.',
      });
    }
    if (request.status !== 'AWAITING_PAYMENT' && request.status !== 'DRAFT') {
      throw new ConflictException({
        code: 'VERIFICATION_NOT_READY',
        message: 'این درخواست آماده پرداخت نیست.',
      });
    }
    if (request.steps.some((step) => step.input === null)) {
      throw new BadRequestException({
        code: 'VERIFICATION_INCOMPLETE',
        message: 'ابتدا اطلاعات همه مراحل را تکمیل کنید.',
      });
    }

    const totalToman = request.steps.reduce((sum, step) => sum + step.priceToman, 0);
    if (request.status !== 'AWAITING_PAYMENT' || request.totalToman !== totalToman) {
      await this.prisma.verificationRequest.update({
        where: { id: requestId },
        data: { status: 'AWAITING_PAYMENT', totalToman },
      });
    }

    if (totalToman <= 0) {
      await this.prisma.verificationRequest.update({
        where: { id: requestId },
        data: { status: 'PAID' },
      });
      void this.processRequest(requestId);
      return { applied: true as const };
    }

    return this.payments.checkoutVerification({
      userId,
      requestId,
      amountToman: totalToman,
      useWallet,
      returnPath: `/dashboard/verifications/${requestId}`,
      description: `احراز هویت ${TYPE_LABELS[request.type]}`,
    });
  }

  /**
   * Retries a failed request. Technical failures (provider down, 404, network)
   * are retried for free; rejected data (mismatch) requires paying for the
   * remaining steps again.
   */
  async retry(userId: string, requestId: string, useWallet?: boolean) {
    const request = await this.requireOwned(userId, requestId);
    if (request.status !== 'FAILED') {
      throw new ConflictException({
        code: 'VERIFICATION_NOT_RETRYABLE',
        message: 'این درخواست قابل تلاش مجدد نیست.',
      });
    }
    const retriesUsed = Math.max(0, request.attemptCount - 1);
    if (retriesUsed >= request.maxRetries) {
      throw new ConflictException({
        code: 'VERIFICATION_RETRY_LIMIT_REACHED',
        message:
          'سقف تلاش مجدد این استعلام تکمیل شده است. لطفاً از طریق ثبت تیکت با پشتیبانی در تماس باشید.',
        ticket: this.buildTicketDraft(request),
      });
    }
    const pendingSteps = request.steps.filter((step) => step.status !== 'COMPLETED');
    if (pendingSteps.length === 0) {
      throw new ConflictException({
        code: 'VERIFICATION_NOT_RETRYABLE',
        message: 'همه مراحل این درخواست تکمیل شده‌اند.',
      });
    }
    const needsPayment = pendingSteps.some((step) => step.failureKind === 'REJECTED');
    const amountToman = pendingSteps.reduce((sum, step) => sum + step.priceToman, 0);

    if (!needsPayment || amountToman <= 0) {
      void this.processRequest(requestId);
      return { applied: true as const };
    }

    return this.payments.checkoutVerification({
      userId,
      requestId,
      amountToman,
      useWallet,
      returnPath: `/dashboard/verifications/${requestId}`,
      description: `تلاش مجدد احراز هویت ${TYPE_LABELS[request.type]}`,
    });
  }

  async listMine(userId: string) {
    const rows = await this.prisma.verificationRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        steps: { orderBy: { sortOrder: 'asc' }, include: { inquiryService: true } },
      },
    });
    return rows.map((row) => this.presentRequest(row));
  }

  async getMine(userId: string, id: string) {
    const request = await this.requireOwned(userId, id);
    return this.presentRequest(request);
  }

  async listResults(userId: string) {
    const rows = await this.prisma.inquiryResult.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { inquiryService: { select: { title: true, provider: true, code: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      title: row.inquiryService.title,
      provider: row.provider,
      code: row.code,
      input: row.input,
      result: row.result,
      success: row.success,
      failureKind: row.failureKind,
      attempt: row.attempt,
      error: row.error,
      createdAt: row.createdAt,
    }));
  }

  /**
   * Builds a profile summary from the user's inquiry logs. Identity inquiries
   * return the person's name, father name and national code, while the stored
   * input carries birth date and gender. The latest successful identity
   * inquiry wins.
   */
  async profile(userId: string) {
    const rows = await this.prisma.inquiryResult.findMany({
      where: { userId, success: true },
      orderBy: { createdAt: 'desc' },
      include: { inquiryService: { select: { title: true, code: true } } },
    });

    for (const row of rows) {
      const identity = extractIdentity(row.result, row.input as Record<string, unknown> | null);
      if (!identity) continue;
      return {
        ...identity,
        provider: row.provider,
        sourceTitle: row.inquiryService.title,
        sourceCode: row.inquiryService.code,
        updatedAt: row.createdAt,
      };
    }
    return null;
  }

  async processRequest(requestId: string): Promise<void> {
    const request = await this.prisma.verificationRequest.findUnique({
      where: { id: requestId },
      include: {
        steps: { orderBy: { sortOrder: 'asc' }, include: { inquiryService: true } },
      },
    });
    if (!request) return;
    if (request.status === 'COMPLETED' || request.status === 'PROCESSING') return;

    const attempt = request.attemptCount + 1;
    await this.prisma.verificationRequest.update({
      where: { id: requestId },
      data: { status: 'PROCESSING', attemptCount: { increment: 1 } },
    });

    // A retry resumes from the first unfinished step; completed steps stay as-is.
    await this.prisma.verificationRequestStep.updateMany({
      where: { requestId, status: { not: 'COMPLETED' } },
      data: {
        status: 'PENDING',
        failureKind: null,
        error: null,
        result: Prisma.DbNull,
        startedAt: null,
        completedAt: null,
      },
    });

    let allCompleted = true;
    for (const step of request.steps) {
      if (step.status === 'COMPLETED') continue;
      await this.prisma.verificationRequestStep.update({
        where: { id: step.id },
        data: { status: 'PROCESSING', startedAt: new Date() },
      });

      const input = normalizeStoredInput(
        parseFields(step.inquiryService.fields),
        (step.input ?? {}) as Record<string, unknown>,
      );
      let outcome;
      try {
        outcome = await this.provider.call(
          step.inquiryService.provider,
          step.inquiryService.code,
          input,
        );
      } catch (error) {
        outcome = {
          ok: false,
          data: null,
          error: error instanceof Error ? error.message : 'استعلام ناموفق بود.',
          status: 0,
        };
      }

      const resultJson =
        outcome.data === null || outcome.data === undefined
          ? Prisma.JsonNull
          : (outcome.data as Prisma.InputJsonValue);

      try {
        if (outcome.ok) {
          await this.persistStepOutcome(step, request.userId, input, resultJson, attempt, {
            success: true,
          });
          continue;
        }

        // First failure stops the chain: later inquiries only run after the
        // previous one is confirmed.
        allCompleted = false;
        await this.persistStepOutcome(step, request.userId, input, resultJson, attempt, {
          success: false,
          failureKind: outcome.failureKind ?? 'TECHNICAL',
          error: outcome.error ?? null,
        });
        break;
      } catch (error) {
        // Persisting the provider outcome failed (e.g. a transient DB error).
        // Record a technical failure so the request never stays in PROCESSING.
        this.logger.error(
          `Failed to persist inquiry outcome for step ${step.id}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        allCompleted = false;
        await this.prisma.verificationRequestStep
          .update({
            where: { id: step.id },
            data: {
              status: 'FAILED',
              failureKind: 'TECHNICAL',
              error: 'ثبت نتیجه استعلام ناموفق بود. لطفاً دوباره تلاش کنید.',
              completedAt: new Date(),
            },
          })
          .catch(() => undefined);
        break;
      }
    }

    const status = allCompleted ? 'COMPLETED' : 'FAILED';
    await this.prisma.verificationRequest.update({
      where: { id: requestId },
      data: { status },
    });

    try {
      await this.notifications.notify({
        userId: request.userId,
        type: 'SYSTEM',
        title: status === 'COMPLETED' ? 'احراز هویت انجام شد' : 'احراز هویت ناموفق بود',
        body:
          status === 'COMPLETED'
            ? `نتیجه احراز هویت ${TYPE_LABELS[request.type]} در پروفایل شما ثبت شد.`
            : `استعلام‌های احراز هویت ${TYPE_LABELS[request.type]} ناموفق بودند.`,
        link: `/dashboard/verifications/${requestId}`,
      });
    } catch (error) {
      this.logger.warn(`Verification notification failed: ${String(error)}`);
    }
  }

  /**
   * Stores a step's provider outcome. Each attempt is appended as its own
   * inquiry log row so admins and users can see the full retry history,
   * including the provider response.
   */
  private async persistStepOutcome(
    step: { id: string; inquiryServiceId: string; inquiryService: InquiryService },
    userId: string,
    input: Record<string, unknown>,
    resultJson: Prisma.InputJsonValue | typeof Prisma.JsonNull,
    attempt: number,
    outcome: {
      success: boolean;
      failureKind?: 'TECHNICAL' | 'REJECTED' | null;
      error?: string | null;
    },
  ): Promise<void> {
    const data = {
      userId,
      inquiryServiceId: step.inquiryServiceId,
      requestStepId: step.id,
      provider: step.inquiryService.provider,
      code: step.inquiryService.code,
      input: input as Prisma.InputJsonValue,
      result: resultJson,
      success: outcome.success,
      failureKind: outcome.success ? null : (outcome.failureKind ?? 'TECHNICAL'),
      attempt,
      error: outcome.error ?? null,
    };

    await this.prisma.$transaction([
      this.prisma.verificationRequestStep.update({
        where: { id: step.id },
        data: outcome.success
          ? {
              status: 'COMPLETED',
              failureKind: null,
              result: resultJson,
              error: null,
              completedAt: new Date(),
            }
          : {
              status: 'FAILED',
              failureKind: outcome.failureKind ?? 'TECHNICAL',
              result: resultJson,
              error: outcome.error ?? null,
              completedAt: new Date(),
            },
      }),
      this.prisma.inquiryResult.create({ data }),
    ]);
  }

  /**
   * Recovers requests stuck in PROCESSING (e.g. the API restarted or a provider
   * call never settled). A request whose active step has been running longer
   * than the timeout is marked FAILED as a technical error so the user can
   * retry for free instead of waiting forever.
   */
  async failStaleProcessing(timeoutSeconds: number): Promise<number> {
    const cutoff = new Date(Date.now() - timeoutSeconds * 1000);
    const stale = await this.prisma.verificationRequest.findMany({
      where: { status: 'PROCESSING' },
      include: {
        steps: { select: { id: true, status: true, startedAt: true } },
      },
    });

    let failed = 0;
    for (const request of stale) {
      const startedAt = request.steps.reduce<Date | null>((latest, step) => {
        if (step.status !== 'PROCESSING' || !step.startedAt) return latest;
        return !latest || step.startedAt > latest ? step.startedAt : latest;
      }, null);
      const reference = startedAt ?? request.updatedAt;
      if (reference > cutoff) continue;

      if (request.steps.every((step) => step.status === 'COMPLETED')) {
        await this.prisma.verificationRequest.update({
          where: { id: request.id },
          data: { status: 'COMPLETED' },
        });
        continue;
      }

      await this.prisma.$transaction([
        this.prisma.verificationRequestStep.updateMany({
          where: { requestId: request.id, status: 'PROCESSING' },
          data: {
            status: 'FAILED',
            failureKind: 'TECHNICAL',
            error: 'زمان انجام استعلام به پایان رسید. لطفاً دوباره تلاش کنید.',
            completedAt: new Date(),
          },
        }),
        this.prisma.verificationRequest.update({
          where: { id: request.id },
          data: { status: 'FAILED' },
        }),
      ]);
      failed += 1;
    }
    return failed;
  }

  // ---- Admin ----

  async adminListServices() {
    const rows = await this.prisma.inquiryService.findMany({
      orderBy: [{ provider: 'asc' }, { sortOrder: 'asc' }, { title: 'asc' }],
    });
    return rows.map((row) => ({
      ...this.presentService(row),
      isActive: row.isActive,
      productCode: row.productCode,
      syncedAt: row.syncedAt,
      needsSync: row.priceToman > 0 && (!row.productCode || row.syncedAt === null),
    }));
  }

  async adminUpdateService(id: string, dto: UpdateInquiryServiceDto) {
    const existing = await this.prisma.inquiryService.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'INQUIRY_NOT_FOUND', message: 'استعلام پیدا نشد.' });
    }
    const updated = await this.prisma.inquiryService.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.priceToman !== undefined ? { priceToman: dto.priceToman } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    return this.presentService(updated);
  }

  async syncPayPing() {
    if (!this.payping.configured) {
      throw new BadRequestException({
        code: 'PAYPING_NOT_CONFIGURED',
        message: 'درگاه پی‌پینگ پیکربندی نشده است.',
      });
    }
    const services = await this.prisma.inquiryService.findMany({
      where: { isActive: true, priceToman: { gt: 0 } },
      orderBy: { sortOrder: 'asc' },
    });

    let created = 0;
    let updated = 0;
    let failed = 0;
    const items: {
      id: string;
      title: string;
      action: string;
      productCode: string | null;
      message?: string;
    }[] = [];

    for (const service of services) {
      const payload = {
        title: (service.title.startsWith('استعلام')
          ? service.title
          : `استعلام ${service.title}`
        ).slice(0, 100),
        description: service.description,
        amount: service.priceToman,
        defineAmountByUser: false,
        quantity: 1,
      };
      try {
        let productCode = service.productCode;
        let action: 'created' | 'updated' = 'updated';
        if (productCode) {
          try {
            await this.payping.updateProduct(productCode, payload);
          } catch (error) {
            if (!isMissingProductError(error)) throw error;
            const result = await this.payping.createProduct(payload);
            productCode = result.code;
            action = 'created';
          }
        } else {
          const result = await this.payping.createProduct(payload);
          productCode = result.code;
          action = 'created';
        }
        await this.prisma.inquiryService.update({
          where: { id: service.id },
          data: { productCode, syncedAt: new Date() },
        });
        if (action === 'created') created += 1;
        else updated += 1;
        items.push({ id: service.id, title: service.title, action, productCode });
      } catch (error) {
        failed += 1;
        items.push({
          id: service.id,
          title: service.title,
          action: 'failed',
          productCode: service.productCode,
          message: error instanceof Error ? error.message : 'همگام‌سازی ناموفق بود.',
        });
      }
    }

    return { configured: true, created, updated, failed, items };
  }

  async adminGetConfigs() {
    const configs = await this.prisma.verificationConfig.findMany({
      include: {
        steps: { orderBy: { sortOrder: 'asc' }, include: { inquiryService: true } },
      },
    });
    return configs.map((config) => ({
      type: config.type,
      title: config.title,
      description: config.description,
      isActive: config.isActive,
      maxRetries: config.maxRetries,
      steps: config.steps.map((step) => ({
        id: step.id,
        sortOrder: step.sortOrder,
        inquiryServiceId: step.inquiryServiceId,
        service: this.presentService(step.inquiryService),
      })),
    }));
  }

  async adminUpdateConfig(type: VerificationType, dto: UpdateVerificationConfigDto) {
    const config = await this.prisma.verificationConfig.findUnique({ where: { type } });
    if (!config) {
      throw new NotFoundException({ code: 'CONFIG_NOT_FOUND', message: 'پیکربندی پیدا نشد.' });
    }
    const ids = dto.steps.map((step) => step.inquiryServiceId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException({
        code: 'DUPLICATE_STEP',
        message: 'هر استعلام فقط یک بار قابل انتخاب است.',
      });
    }
    const services = await this.prisma.inquiryService.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (services.length !== ids.length) {
      throw new BadRequestException({
        code: 'INVALID_STEP',
        message: 'یکی از استعلام‌های انتخاب‌شده معتبر نیست.',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.verificationConfig.update({
        where: { id: config.id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.maxRetries !== undefined ? { maxRetries: dto.maxRetries } : {}),
        },
      });
      await tx.verificationConfigStep.deleteMany({ where: { configId: config.id } });
      if (dto.steps.length > 0) {
        await tx.verificationConfigStep.createMany({
          data: dto.steps.map((step, index) => ({
            configId: config.id,
            inquiryServiceId: step.inquiryServiceId,
            sortOrder: step.sortOrder ?? index,
          })),
        });
      }
    });
    return this.adminGetConfigs();
  }

  async adminListResults(search?: string) {
    const term = search?.trim();
    const where: Prisma.InquiryResultWhereInput = term
      ? {
          user: {
            OR: [
              { phone: { contains: term } },
              { email: { contains: term, mode: 'insensitive' } },
              { displayName: { contains: term, mode: 'insensitive' } },
            ],
          },
        }
      : {};

    const rows = await this.prisma.inquiryResult.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: {
        inquiryService: { select: { title: true, provider: true, code: true } },
        user: { select: { id: true, displayName: true, phone: true, email: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      user: row.user,
      title: row.inquiryService.title,
      provider: row.provider,
      code: row.code,
      input: row.input,
      result: row.result,
      success: row.success,
      failureKind: row.failureKind,
      attempt: row.attempt,
      error: row.error,
      createdAt: row.createdAt,
    }));
  }

  private buildTicketDraft(request: {
    id: string;
    type: VerificationType;
    attemptCount: number;
    maxRetries: number;
    steps: {
      status: string;
      failureKind: string | null;
      error: string | null;
      inquiryService: { title: string };
    }[];
  }) {
    const failedSteps = request.steps.filter((step) => step.status !== 'COMPLETED');
    const attempts = Math.max(1, request.attemptCount);
    const lines = [
      'سلام،',
      `استعلام احراز هویت «${TYPE_LABELS[request.type]}» پس از ${attempts.toLocaleString(
        'fa-IR',
      )} تلاش ناموفق بود و به سقف تلاش مجدد (${request.maxRetries.toLocaleString(
        'fa-IR',
      )} بار) رسیده است.`,
      '',
      `شناسه درخواست: ${request.id}`,
      `نوع احراز هویت: ${TYPE_LABELS[request.type]}`,
      '',
      'مراحل ناموفق:',
      ...failedSteps.map((step, index) => {
        const kind =
          step.failureKind === 'REJECTED'
            ? 'عدم تطبیق اطلاعات'
            : step.failureKind === 'TECHNICAL'
              ? 'خطای سرویس استعلام'
              : 'خطای نامشخص';
        return `${index + 1}. ${step.inquiryService.title} — ${kind}${
          step.error ? `: ${step.error}` : ''
        }`;
      }),
      '',
      'لطفاً بررسی و راهنمایی کنید. با تشکر.',
    ];
    return {
      subject: `پیگیری خطای استعلام ${TYPE_LABELS[request.type]} - ${request.id.slice(0, 8)}`,
      message: lines.join('\n'),
      category: 'TECHNICAL' as const,
    };
  }

  private async requireOwned(userId: string, id: string) {
    const request = await this.prisma.verificationRequest.findFirst({
      where: { id, userId },
      include: {
        steps: { orderBy: { sortOrder: 'asc' }, include: { inquiryService: true } },
      },
    });
    if (!request) {
      throw new NotFoundException({
        code: 'VERIFICATION_NOT_FOUND',
        message: 'درخواست احراز هویت پیدا نشد.',
      });
    }
    return request;
  }

  /**
   * Picks the request the user should continue. A finished request wins (so a
   * completed tick is never paid for twice), then an already paid/processing
   * one, then the request with the most completed (already paid) inquiries.
   * This prevents abandoning a partially successful request and paying the
   * full price for a fresh one.
   */
  private async findResumeTarget(userId: string, type: VerificationType) {
    const existing = await this.prisma.verificationRequest.findMany({
      where: { userId, type },
      orderBy: { createdAt: 'desc' },
      include: { steps: { select: { status: true, priceToman: true, input: true } } },
    });
    if (existing.length === 0) return null;

    const completed = existing.find((request) => request.status === 'COMPLETED');
    if (completed) return completed;

    const inFlight = existing.find(
      (request) => request.status === 'PAID' || request.status === 'PROCESSING',
    );
    if (inFlight) return inFlight;

    const progress = (request: (typeof existing)[number]) => ({
      completedValue: request.steps
        .filter((step) => step.status === 'COMPLETED')
        .reduce((sum, step) => sum + step.priceToman, 0),
      filled: request.steps.filter((step) => step.input !== null).length,
    });

    return [...existing].sort((a, b) => {
      const left = progress(a);
      const right = progress(b);
      return (
        right.completedValue - left.completedValue ||
        right.filled - left.filled ||
        b.createdAt.getTime() - a.createdAt.getTime()
      );
    })[0];
  }

  private presentService(service: InquiryService) {
    return {
      id: service.id,
      provider: service.provider,
      code: service.code,
      title: service.title,
      description: service.description,
      fields: parseFields(service.fields),
      priceToman: service.priceToman,
    };
  }

  private presentRequest(request: {
    id: string;
    type: VerificationType;
    status: string;
    totalToman: number;
    maxRetries: number;
    attemptCount: number;
    createdAt: Date;
    updatedAt: Date;
    steps: {
      id: string;
      sortOrder: number;
      status: string;
      failureKind: string | null;
      input: Prisma.JsonValue;
      result: Prisma.JsonValue;
      error: string | null;
      priceToman: number;
      startedAt: Date | null;
      completedAt: Date | null;
      inquiryService: InquiryService;
    }[];
  }) {
    const pendingSteps = request.steps.filter((step) => step.status !== 'COMPLETED');
    const needsPayment = pendingSteps.some((step) => step.failureKind === 'REJECTED');
    const retriesUsed = Math.max(0, request.attemptCount - 1);
    const retriesRemaining = Math.max(0, request.maxRetries - retriesUsed);
    const retryLimitReached =
      request.status === 'FAILED' && pendingSteps.length > 0 && retriesRemaining === 0;
    const retry =
      request.status === 'FAILED' && pendingSteps.length > 0 && retriesRemaining > 0
        ? {
            kind: needsPayment ? ('PAID' as const) : ('FREE' as const),
            amountToman: needsPayment
              ? pendingSteps.reduce((sum, step) => sum + step.priceToman, 0)
              : 0,
          }
        : null;
    const ticketDraft =
      request.status === 'FAILED' && pendingSteps.length > 0
        ? this.buildTicketDraft(request)
        : null;

    return {
      id: request.id,
      type: request.type,
      typeLabel: TYPE_LABELS[request.type],
      status: request.status,
      totalToman: request.totalToman,
      maxRetries: request.maxRetries,
      attemptCount: request.attemptCount,
      retriesUsed,
      retriesRemaining,
      retryLimitReached,
      retry,
      ticketDraft,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      steps: request.steps.map((step) => ({
        id: step.id,
        sortOrder: step.sortOrder,
        status: step.status,
        failureKind: step.failureKind,
        input: step.input,
        error: step.error,
        priceToman: step.priceToman,
        startedAt: step.startedAt,
        completedAt: step.completedAt,
        service: this.presentService(step.inquiryService),
      })),
    };
  }
}

const LEGACY_KEYS: Record<string, string[]> = {
  nationalId: ['nationalCode', 'national_code'],
  date: ['birthDate', 'birth_date'],
  card: ['cardNumber', 'card_number'],
  iban: ['iban', 'IBAN'],
  mobile: ['mobile'],
  phone: ['phone', 'phoneNumber'],
  email: ['email'],
};

/**
 * Requests created before the provider-key fix stored camelCase inputs while
 * the current field definitions use provider-specific keys. Map by type so a
 * retry sends the right payload.
 */
function normalizeStoredInput(
  fields: InquiryField[],
  stored: Record<string, unknown>,
): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const field of fields) {
    let value = stored[field.key];
    if (value === undefined) {
      for (const key of LEGACY_KEYS[field.type] ?? []) {
        if (stored[key] !== undefined) {
          value = stored[key];
          break;
        }
      }
    }
    if (value !== undefined) output[field.key] = providerValueFor(field, value);
  }
  return output;
}

function findIdentityPayload(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findIdentityPayload(item);
      if (found) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    ['first_name', 'firstName', 'last_name', 'lastName', 'father_name', 'fatherName'].some(
      (key) => typeof record[key] === 'string' && (record[key] as string).trim() !== '',
    )
  ) {
    return record;
  }
  for (const key of ['response_body', 'data', 'result', 'payload']) {
    const found = findIdentityPayload(record[key]);
    if (found) return found;
  }
  return null;
}

function readString(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return null;
}

function extractIdentity(result: Prisma.JsonValue, input: Record<string, unknown> | null) {
  const data = findIdentityPayload(result);
  if (!data) return null;

  const firstName = readString(data, ['first_name', 'firstName', 'firstname']);
  const lastName = readString(data, ['last_name', 'lastName', 'lastname', 'family']);
  const fatherName = readString(data, ['father_name', 'fatherName']);
  if (!firstName && !lastName && !fatherName) return null;

  const nationalCode =
    readString(data, ['national_code', 'nationalCode', 'nationalId']) ??
    (input ? readString(input, ['national_code', 'nationalCode', 'nationalId']) : null);
  const birthDate = input ? readString(input, ['birth_date', 'birthDate', 'date']) : null;
  const genderValue = input?.['gender'];
  const gender =
    genderValue === true || genderValue === 'male' || genderValue === 'M'
      ? 'male'
      : genderValue === false || genderValue === 'female' || genderValue === 'F'
        ? 'female'
        : null;
  const alive =
    typeof data.alive === 'boolean'
      ? data.alive
      : typeof data.is_dead === 'boolean'
        ? !data.is_dead
        : null;
  const matched = typeof data.matched === 'boolean' ? data.matched : null;

  return {
    firstName,
    lastName,
    fullName: [firstName, lastName].filter(Boolean).join(' ') || null,
    fatherName,
    nationalCode,
    birthDate,
    gender,
    genderLabel: gender === 'male' ? 'مرد' : gender === 'female' ? 'زن' : null,
    alive,
    matched,
  };
}
