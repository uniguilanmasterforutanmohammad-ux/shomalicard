import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BoostType, Payment, PaymentPurpose, PlanInterval } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { BillingService } from '../billing/billing.service';
import { BoostService } from '../boosts/boost.service';
import { InvoicesService } from '../invoices/invoices.service';
import { PayPingClient } from '../payping/payping.client';
import { PrismaService } from '../prisma/prisma.service';
import type { RenewPlanDto } from '../billing/dto/renew-plan.dto';
import type { UpgradePlanDto } from '../billing/dto/upgrade-plan.dto';
import type { PurchaseBoostDto } from '../boosts/dto/purchase-boost.dto';

export type CheckoutResult =
  | { applied: true; overview: unknown }
  | { applied: true; boost: unknown }
  | {
      applied: false;
      paymentId: string;
      gatewayUrl: string;
      amountToman: number;
    };

export interface PaymentCallbackResult {
  redirectUrl: string;
}

interface CallbackFields {
  status: string | null;
  clientRefId: string | null;
  paymentCode: string | null;
  paymentRefId: number | null;
  amount: number | null;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly webOrigin: string;
  private readonly callbackUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PayPingClient,
    private readonly billing: BillingService,
    private readonly boosts: BoostService,
    private readonly invoices: InvoicesService,
    config: ConfigService,
  ) {
    this.webOrigin = config.get<string>('WEB_ORIGIN', 'http://localhost:3000').replace(/\/+$/, '');
    this.callbackUrl =
      config.get<string>('PAYPING_CALLBACK_URL')?.trim() ||
      `${this.webOrigin}/api/v1/payments/payping/callback`;
  }

  async checkoutPlanUpgrade(userId: string, dto: UpgradePlanDto): Promise<CheckoutResult> {
    const { plan, priceToman } = await this.billing.prepareUpgrade(
      userId,
      dto.planId,
      dto.interval,
    );

    if (priceToman <= 0) {
      const overview = await this.billing.applyUpgrade(userId, plan.id, dto.interval, priceToman);
      return { applied: true, overview };
    }

    return this.startPayment({
      userId,
      purpose: 'PLAN_UPGRADE',
      amountToman: priceToman,
      planId: plan.id,
      interval: dto.interval,
      returnPath: '/dashboard',
      description: `ارتقای طرح به ${plan.name}`,
    });
  }

  async checkoutPlanRenew(userId: string, dto: RenewPlanDto): Promise<CheckoutResult> {
    const { plan, priceToman } = await this.billing.prepareRenew(userId, dto.interval);

    if (priceToman <= 0) {
      const overview = await this.billing.applyRenew(userId, plan.id, dto.interval, priceToman);
      return { applied: true, overview };
    }

    return this.startPayment({
      userId,
      purpose: 'PLAN_RENEW',
      amountToman: priceToman,
      planId: plan.id,
      interval: dto.interval,
      returnPath: '/dashboard',
      description: `تمدید اشتراک ${plan.name}`,
    });
  }

  async checkoutBoost(userId: string, dto: PurchaseBoostDto): Promise<CheckoutResult> {
    const prepared = await this.boosts.preparePurchase(userId, dto);

    if (prepared.priceToman <= 0) {
      const boost = await this.boosts.applyPurchase(prepared);
      return { applied: true, boost };
    }

    return this.startPayment({
      userId,
      purpose: 'BOOST',
      amountToman: prepared.priceToman,
      boostBusinessId: prepared.business.id,
      boostType: prepared.type,
      boostDays: prepared.days,
      returnPath: `/dashboard/businesses/${prepared.business.id}/boost`,
      description: `افزایش بازدید ${prepared.business.name}`,
    });
  }

  async status(userId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, userId },
    });
    if (!payment) {
      throw new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'پرداخت پیدا نشد.' });
    }
    return this.present(payment);
  }

  fallbackUrl(): string {
    return `${this.webOrigin}/dashboard?payment=failed`;
  }

  async handleCallback(body: Record<string, unknown>): Promise<PaymentCallbackResult> {
    const fields = parseCallbackFields(body);
    if (!fields.clientRefId) {
      return { redirectUrl: this.failureUrl(null, 'اطلاعات بازگشتی درگاه کامل نیست.') };
    }

    const payment = await this.prisma.payment.findUnique({
      where: { clientRefId: fields.clientRefId },
    });
    if (!payment) {
      return { redirectUrl: this.failureUrl(null, 'پرداخت مورد نظر پیدا نشد.') };
    }

    if (payment.status === 'PAID') {
      return { redirectUrl: this.successUrl(payment) };
    }

    if (fields.status !== '1') {
      await this.markFailed(payment.id, 'پرداخت توسط کاربر لغو شد یا ناموفق بود.');
      return {
        redirectUrl: this.failureUrl(payment, 'پرداخت ناموفق بود یا لغو شد.'),
      };
    }

    if (!fields.paymentCode || !fields.paymentRefId) {
      await this.markFailed(payment.id, 'شناسه پرداخت در بازگشت درگاه موجود نیست.');
      return {
        redirectUrl: this.failureUrl(payment, 'اطلاعات بازگشتی درگاه کامل نیست.'),
      };
    }

    let verified;
    try {
      verified = await this.payping.verifyPayment({
        paymentRefId: fields.paymentRefId,
        paymentCode: fields.paymentCode,
        amount: payment.amountToman,
      });
    } catch (error) {
      this.logger.warn(`Verify failed for payment ${payment.id}: ${String(error)}`);
      // Keep the payment pending: PayPing may still be processing it and the
      // callback can be retried instead of losing a captured payment.
      await this.noteFailure(payment.id, 'تأیید پرداخت در پی‌پینگ ناموفق بود.');
      return {
        redirectUrl: this.failureUrl(
          payment,
          'تأیید پرداخت انجام نشد. اگر مبلغ کسر شد با پشتیبانی تماس بگیرید.',
        ),
      };
    }

    if (!verified.alreadyVerified) {
      if (verified.amount !== payment.amountToman) {
        await this.markFailed(payment.id, 'مبلغ تأییدشده با مبلغ سفارش مغایرت دارد.');
        return { redirectUrl: this.failureUrl(payment, 'مبلغ پرداخت با سفارش هم‌خوانی ندارد.') };
      }
      if (verified.clientRefId && verified.clientRefId !== payment.clientRefId) {
        await this.markFailed(payment.id, 'شناسه ارجاع پرداخت مغایرت دارد.');
        return { redirectUrl: this.failureUrl(payment, 'اطلاعات پرداخت معتبر نیست.') };
      }
    }

    try {
      await this.fulfill(payment, fields);
    } catch (error) {
      this.logger.error(`Fulfillment failed for payment ${payment.id}`, error as Error);
      await this.noteFailure(payment.id, 'ثبت سفارش پس از پرداخت ناموفق بود.');
      return {
        redirectUrl: this.failureUrl(
          payment,
          'پرداخت انجام شد اما ثبت سفارش ناموفق بود. با پشتیبانی تماس بگیرید.',
        ),
      };
    }

    return { redirectUrl: this.successUrl(payment) };
  }

  private async startPayment(input: {
    userId: string;
    purpose: PaymentPurpose;
    amountToman: number;
    returnPath: string;
    description: string;
    planId?: string;
    interval?: PlanInterval;
    boostBusinessId?: string;
    boostType?: BoostType;
    boostDays?: number;
  }): Promise<CheckoutResult> {
    if (!this.payping.configured) {
      throw new BadGatewayException({
        code: 'PAYPING_NOT_CONFIGURED',
        message: 'درگاه پی‌پینگ پیکربندی نشده است. توکن PAYPING_TOKEN را تنظیم کنید.',
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { phone: true, email: true, displayName: true },
    });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'حساب کاربری پیدا نشد.' });
    }

    const clientRefId = randomUUID();
    const payment = await this.prisma.payment.create({
      data: {
        userId: input.userId,
        purpose: input.purpose,
        amountToman: input.amountToman,
        clientRefId,
        returnPath: input.returnPath,
        planId: input.planId ?? null,
        interval: input.interval ?? null,
        boostBusinessId: input.boostBusinessId ?? null,
        boostType: input.boostType ?? null,
        boostDays: input.boostDays ?? null,
      },
    });

    try {
      const gateway = await this.payping.createPayment({
        amount: input.amountToman,
        returnUrl: this.callbackUrl,
        clientRefId,
        payerIdentity: user.phone ?? user.email ?? null,
        payerName: user.displayName ?? null,
        description: input.description,
      });

      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { paymentCode: gateway.paymentCode, gatewayUrl: gateway.url },
      });

      return {
        applied: false,
        paymentId: payment.id,
        gatewayUrl: gateway.url,
        amountToman: input.amountToman,
      };
    } catch (error) {
      await this.markFailed(
        payment.id,
        error instanceof Error ? error.message : 'ساخت پرداخت در پی‌پینگ ناموفق بود.',
      );
      throw error;
    }
  }

  private async fulfill(payment: Payment, fields: CallbackFields): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: 'PENDING' },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentCode: fields.paymentCode,
          paymentRefId: fields.paymentRefId ? BigInt(fields.paymentRefId) : null,
        },
      });
      if (claimed.count === 0) return;

      switch (payment.purpose) {
        case 'PLAN_UPGRADE': {
          if (!payment.planId || !payment.interval) {
            throw new BadRequestException({
              code: 'PAYMENT_INCOMPLETE',
              message: 'اطلاعات سفارش پرداخت کامل نیست.',
            });
          }
          await this.billing.applyUpgradeTx(
            tx,
            payment.userId,
            payment.planId,
            payment.interval,
            payment.amountToman,
          );
          break;
        }
        case 'PLAN_RENEW': {
          if (!payment.planId || !payment.interval) {
            throw new BadRequestException({
              code: 'PAYMENT_INCOMPLETE',
              message: 'اطلاعات سفارش پرداخت کامل نیست.',
            });
          }
          await this.billing.applyRenewTx(
            tx,
            payment.userId,
            payment.planId,
            payment.interval,
            payment.amountToman,
          );
          break;
        }
        case 'BOOST': {
          if (!payment.boostBusinessId || !payment.boostType || !payment.boostDays) {
            throw new BadRequestException({
              code: 'PAYMENT_INCOMPLETE',
              message: 'اطلاعات سفارش پرداخت کامل نیست.',
            });
          }
          const business = await tx.business.findFirst({
            where: { id: payment.boostBusinessId, ownerId: payment.userId },
            select: { id: true, cityId: true, categoryId: true },
          });
          if (!business) {
            throw new NotFoundException({
              code: 'BUSINESS_NOT_FOUND',
              message: 'کسب‌وکار پیدا نشد.',
            });
          }
          await this.boosts.applyPurchaseTx(tx, {
            business,
            type: payment.boostType,
            days: payment.boostDays,
            priceToman: payment.amountToman,
          });
          break;
        }
      }

      await this.invoices.issueForPaymentTx(tx, payment.id);
    });

    if (payment.purpose === 'PLAN_UPGRADE') {
      await this.billing.overview(payment.userId);
    }
  }

  private async markFailed(paymentId: string, reason: string): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { id: paymentId, status: 'PENDING' },
      data: { status: 'FAILED', failureReason: reason },
    });
  }

  private async noteFailure(paymentId: string, reason: string): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { id: paymentId, status: 'PENDING' },
      data: { failureReason: reason },
    });
  }

  private successUrl(payment: Payment): string {
    const path = payment.returnPath ?? '/dashboard';
    return `${this.webOrigin}${path}?payment=success&paymentId=${payment.id}`;
  }

  private failureUrl(payment: Payment | null, message: string): string {
    const path = payment?.returnPath ?? '/dashboard';
    const query = new URLSearchParams({ payment: 'failed', message });
    if (payment) query.set('paymentId', payment.id);
    return `${this.webOrigin}${path}?${query.toString()}`;
  }

  private present(payment: Payment) {
    return {
      id: payment.id,
      purpose: payment.purpose,
      status: payment.status,
      amountToman: payment.amountToman,
      gatewayUrl: payment.gatewayUrl,
      paidAt: payment.paidAt,
      failureReason: payment.failureReason,
      createdAt: payment.createdAt,
    };
  }
}

function parseCallbackFields(body: Record<string, unknown>): CallbackFields {
  const data = normalizeData(body.data);
  return {
    status: stringOf(body.status ?? data.status),
    clientRefId: stringOf(body.clientRefId ?? data.clientRefId),
    paymentCode: stringOf(body.paymentCode ?? data.paymentCode),
    paymentRefId: numberOf(body.paymentRefId ?? body.refId ?? data.paymentRefId ?? data.refId),
    amount: numberOf(body.amount ?? data.amount),
  };
}

function normalizeData(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function stringOf(value: unknown): string | null {
  if (typeof value === 'string' && value.trim() !== '') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function numberOf(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
