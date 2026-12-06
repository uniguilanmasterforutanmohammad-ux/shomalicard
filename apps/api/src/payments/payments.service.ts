import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BoostType, Payment, PaymentPurpose, PlanInterval } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AccountService } from '../account/account.service';
import { BillingService } from '../billing/billing.service';
import { BoostService } from '../boosts/boost.service';
import { InvoicesService } from '../invoices/invoices.service';
import { VerificationService } from '../inquiries/verification.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PayPingClient } from '../payping/payping.client';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import type { RenewPlanDto } from '../billing/dto/renew-plan.dto';
import type { UpgradePlanDto } from '../billing/dto/upgrade-plan.dto';
import type { PurchaseBoostDto } from '../boosts/dto/purchase-boost.dto';

export type CheckoutResult =
  | { applied: true; overview: unknown; inquiryId?: string }
  | { applied: true; boost: unknown; inquiryId?: string }
  | {
      applied: false;
      paymentId: string;
      gatewayUrl: string;
      amountToman: number;
      inquiryId?: string;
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
  private readonly fakeMode: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PayPingClient,
    private readonly billing: BillingService,
    private readonly boosts: BoostService,
    private readonly invoices: InvoicesService,
    private readonly notifications: NotificationsService,
    @Inject(forwardRef(() => VerificationService))
    private readonly verifications: VerificationService,
    @Inject(forwardRef(() => AccountService))
    private readonly account: AccountService,
    @Inject(forwardRef(() => WalletService))
    private readonly wallet: WalletService,
    config: ConfigService,
  ) {
    this.webOrigin = config.get<string>('WEB_ORIGIN', 'http://localhost:3000').replace(/\/+$/, '');
    this.callbackUrl =
      config.get<string>('PAYPING_CALLBACK_URL')?.trim() ||
      `${this.webOrigin}/api/v1/payments/payping/callback`;
    const provider = config.get<string>('PAYMENT_PROVIDER')?.trim();
    const isProduction = config.get<string>('NODE_ENV') === 'production';
    const wantsFake = provider ? provider === 'fake' : !isProduction;
    if (wantsFake && isProduction) {
      this.logger.warn('PAYMENT_PROVIDER=fake is ignored in production; using PayPing.');
    }
    this.fakeMode = wantsFake && !isProduction;
  }

  async checkoutPlanUpgrade(userId: string, dto: UpgradePlanDto): Promise<CheckoutResult> {
    const { plan, priceToman } = await this.billing.prepareUpgrade(
      userId,
      dto.planId,
      dto.interval,
    );

    if (priceToman <= 0) {
      const overview = await this.billing.applyUpgrade(userId, plan.id, dto.interval, priceToman);
      await this.safeNotify({
        userId,
        type: 'SUBSCRIPTION_CHANGED',
        title: 'طرح شما ارتقا یافت',
        body: `طرح ${plan.name} برای حساب شما فعال شد.`,
        link: '/dashboard',
      });
      return { applied: true, overview };
    }

    return this.startPayment({
      userId,
      purpose: 'PLAN_UPGRADE',
      amountToman: priceToman,
      planId: plan.id,
      interval: dto.interval,
      useWallet: dto.useWallet,
      returnPath: '/dashboard',
      description: `ارتقای طرح به ${plan.name}`,
    });
  }

  async checkoutPlanRenew(userId: string, dto: RenewPlanDto): Promise<CheckoutResult> {
    const { plan, priceToman } = await this.billing.prepareRenew(userId, dto.interval);

    if (priceToman <= 0) {
      const overview = await this.billing.applyRenew(userId, plan.id, dto.interval, priceToman);
      await this.safeNotify({
        userId,
        type: 'SUBSCRIPTION_CHANGED',
        title: 'اشتراک شما تمدید شد',
        body: `طرح ${plan.name} برای دوره جدید فعال شد.`,
        link: '/dashboard',
      });
      return { applied: true, overview };
    }

    return this.startPayment({
      userId,
      purpose: 'PLAN_RENEW',
      amountToman: priceToman,
      planId: plan.id,
      interval: dto.interval,
      useWallet: dto.useWallet,
      returnPath: '/dashboard',
      description: `تمدید اشتراک ${plan.name}`,
    });
  }

  async checkoutBoost(userId: string, dto: PurchaseBoostDto): Promise<CheckoutResult> {
    const prepared = await this.boosts.preparePurchase(userId, dto);

    if (prepared.priceToman <= 0) {
      const boost = await this.boosts.applyPurchase(prepared);
      await this.safeNotify({
        userId,
        type: 'BOOST_ACTIVATED',
        title: 'افزایش بازدید فعال شد',
        body: `${prepared.business.name} — ${prepared.days.toLocaleString('fa-IR')} روز`,
        link: `/dashboard/businesses/${prepared.business.id}/boost`,
      });
      return { applied: true, boost };
    }

    return this.startPayment({
      userId,
      purpose: 'BOOST',
      amountToman: prepared.priceToman,
      boostBusinessId: prepared.business.id,
      boostType: prepared.type,
      boostDays: prepared.days,
      useWallet: dto.useWallet,
      returnPath: `/dashboard/businesses/${prepared.business.id}/boost`,
      description: `افزایش بازدید ${prepared.business.name}`,
    });
  }

  async checkoutVerification(input: {
    userId: string;
    requestId: string;
    amountToman: number;
    returnPath: string;
    description: string;
    useWallet?: boolean;
  }): Promise<CheckoutResult> {
    return this.startPayment({
      userId: input.userId,
      purpose: 'VERIFICATION',
      amountToman: input.amountToman,
      verificationRequestId: input.requestId,
      useWallet: input.useWallet,
      returnPath: input.returnPath,
      description: input.description,
    });
  }

  async checkoutAssetInquiry(input: {
    userId: string;
    inquiryId: string;
    amountToman: number;
    returnPath: string;
    description: string;
    useWallet?: boolean;
  }): Promise<CheckoutResult> {
    return this.startPayment({
      userId: input.userId,
      purpose: 'ASSET_INQUIRY',
      amountToman: input.amountToman,
      assetInquiryId: input.inquiryId,
      useWallet: input.useWallet,
      returnPath: input.returnPath,
      description: input.description,
    });
  }

  async checkoutWalletTopup(userId: string, amountToman: number): Promise<CheckoutResult> {
    const settings = await this.wallet.settings();
    if (!settings.enabled) {
      throw new BadRequestException({
        code: 'WALLET_DISABLED',
        message: 'کیف پول در حال حاضر فعال نیست.',
      });
    }
    if (!Number.isInteger(amountToman) || amountToman <= 0) {
      throw new BadRequestException({
        code: 'WALLET_INVALID_AMOUNT',
        message: 'مبلغ شارژ نامعتبر است.',
      });
    }
    if (amountToman < settings.minTopupToman) {
      throw new BadRequestException({
        code: 'WALLET_MIN_TOPUP',
        message: `حداقل مبلغ واریز ${settings.minTopupToman.toLocaleString('fa-IR')} تومان است.`,
      });
    }
    const balance = await this.wallet.balance(userId);
    if (balance + amountToman > settings.maxBalanceToman) {
      throw new BadRequestException({
        code: 'WALLET_MAX_BALANCE',
        message: `حداکثر موجودی کیف پول ${settings.maxBalanceToman.toLocaleString('fa-IR')} تومان است.`,
      });
    }

    return this.startPayment({
      userId,
      purpose: 'WALLET_TOPUP',
      amountToman,
      returnPath: '/dashboard/wallet',
      description: 'شارژ کیف پول',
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

  /** Confirm a fake (local-only) payment and run the real fulfillment flow. */
  async confirmFakePayment(userId: string, paymentId: string): Promise<PaymentCallbackResult> {
    const payment = await this.requireFakePayment(userId, paymentId);
    if (payment.status === 'PAID') {
      return { redirectUrl: this.successUrl(payment) };
    }
    if (payment.status !== 'PENDING') {
      return { redirectUrl: this.failureUrl(payment, 'این پرداخت دیگر قابل تأیید نیست.') };
    }

    const fields: CallbackFields = {
      status: '1',
      clientRefId: payment.clientRefId,
      paymentCode: `FAKE-${payment.id.slice(0, 8).toUpperCase()}`,
      paymentRefId: Date.now(),
      amount: payment.amountToman,
    };

    try {
      await this.fulfill(payment, fields);
    } catch (error) {
      this.logger.error(`Fake fulfillment failed for payment ${payment.id}`, error as Error);
      await this.noteFailure(payment, 'ثبت سفارش پس از پرداخت آزمایشی ناموفق بود.');
      return {
        redirectUrl: this.failureUrl(payment, 'پرداخت آزمایشی انجام شد اما ثبت سفارش ناموفق بود.'),
      };
    }

    return { redirectUrl: this.successUrl(payment) };
  }

  /** Cancel a fake (local-only) payment. */
  async cancelFakePayment(userId: string, paymentId: string): Promise<PaymentCallbackResult> {
    const payment = await this.requireFakePayment(userId, paymentId);
    if (payment.status === 'PENDING') {
      await this.markFailed(payment, 'پرداخت آزمایشی توسط کاربر لغو شد.');
    }
    return { redirectUrl: this.failureUrl(payment, 'پرداخت آزمایشی لغو شد.') };
  }

  private async requireFakePayment(userId: string, paymentId: string): Promise<Payment> {
    if (!this.fakeMode) {
      throw new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'پرداخت پیدا نشد.' });
    }
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, userId },
    });
    if (!payment) {
      throw new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'پرداخت پیدا نشد.' });
    }
    return payment;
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
      await this.markFailed(payment, 'پرداخت توسط کاربر لغو شد یا ناموفق بود.');
      return {
        redirectUrl: this.failureUrl(payment, 'پرداخت ناموفق بود یا لغو شد.'),
      };
    }

    if (!fields.paymentCode || !fields.paymentRefId) {
      await this.markFailed(payment, 'شناسه پرداخت در بازگشت درگاه موجود نیست.');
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
      await this.noteFailure(payment, 'تأیید پرداخت در پی‌پینگ ناموفق بود.');
      return {
        redirectUrl: this.failureUrl(
          payment,
          'تأیید پرداخت انجام نشد. اگر مبلغ کسر شد با پشتیبانی تماس بگیرید.',
        ),
      };
    }

    if (!verified.alreadyVerified) {
      if (verified.amount !== payment.amountToman) {
        await this.markFailed(payment, 'مبلغ تأییدشده با مبلغ سفارش مغایرت دارد.');
        return { redirectUrl: this.failureUrl(payment, 'مبلغ پرداخت با سفارش هم‌خوانی ندارد.') };
      }
      if (verified.clientRefId && verified.clientRefId !== payment.clientRefId) {
        await this.markFailed(payment, 'شناسه ارجاع پرداخت مغایرت دارد.');
        return { redirectUrl: this.failureUrl(payment, 'اطلاعات پرداخت معتبر نیست.') };
      }
    }

    try {
      await this.fulfill(payment, fields);
    } catch (error) {
      this.logger.error(`Fulfillment failed for payment ${payment.id}`, error as Error);
      await this.noteFailure(payment, 'ثبت سفارش پس از پرداخت ناموفق بود.');
      return {
        redirectUrl: this.failureUrl(
          payment,
          'پرداخت انجام شد اما ثبت سفارش ناموفق بود. با پشتیبانی تماس بگیرید.',
        ),
      };
    }

    return { redirectUrl: this.successUrl(payment) };
  }

  private async tryPayWithWallet(
    input: Parameters<PaymentsService['startPayment']>[0],
  ): Promise<CheckoutResult | null> {
    if (input.useWallet === false) return null;
    if (input.amountToman <= 0) return null;
    const settings = await this.wallet.settings();
    if (!settings.enabled) return null;
    const balance = await this.wallet.balance(input.userId);
    if (balance < input.amountToman) return null;

    const payment = await this.prisma.payment.create({
      data: {
        userId: input.userId,
        purpose: input.purpose,
        amountToman: input.amountToman,
        clientRefId: randomUUID(),
        returnPath: input.returnPath,
        planId: input.planId ?? null,
        interval: input.interval ?? null,
        boostBusinessId: input.boostBusinessId ?? null,
        boostType: input.boostType ?? null,
        boostDays: input.boostDays ?? null,
        verificationRequestId: input.verificationRequestId ?? null,
        assetInquiryId: input.assetInquiryId ?? null,
      },
    });

    const fields: CallbackFields = {
      status: '1',
      clientRefId: payment.clientRefId,
      paymentCode: `WALLET-${payment.id.slice(0, 8).toUpperCase()}`,
      paymentRefId: Date.now(),
      amount: payment.amountToman,
    };

    try {
      await this.fulfill(payment, fields, { wallet: true });
    } catch (error) {
      this.logger.error(`Wallet payment failed for ${payment.id}`, error as Error);
      await this.markFailed(payment, 'پرداخت با کیف پول ناموفق بود.');
      return null;
    }

    return {
      applied: true,
      overview: null,
      ...(input.assetInquiryId ? { inquiryId: input.assetInquiryId } : {}),
    };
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
    verificationRequestId?: string;
    assetInquiryId?: string;
    useWallet?: boolean;
  }): Promise<CheckoutResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { phone: true, email: true, displayName: true },
    });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'حساب کاربری پیدا نشد.' });
    }

    // When the wallet covers the full amount, settle instantly from the balance
    // instead of sending the user to the gateway.
    if (input.purpose !== 'WALLET_TOPUP') {
      const walletResult = await this.tryPayWithWallet(input);
      if (walletResult) return walletResult;
    }

    if (!this.fakeMode && !this.payping.configured) {
      throw new BadGatewayException({
        code: 'PAYPING_NOT_CONFIGURED',
        message: 'درگاه پی‌پینگ پیکربندی نشده است. توکن PAYPING_TOKEN را تنظیم کنید.',
      });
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
        verificationRequestId: input.verificationRequestId ?? null,
        assetInquiryId: input.assetInquiryId ?? null,
      },
    });

    if (this.fakeMode) {
      const gatewayUrl = `${this.webOrigin}/pay/fake/${payment.id}`;
      const updated = await this.prisma.payment.update({
        where: { id: payment.id },
        data: { paymentCode: `FAKE-${payment.id.slice(0, 8).toUpperCase()}`, gatewayUrl },
      });
      return {
        applied: false,
        paymentId: updated.id,
        gatewayUrl,
        amountToman: input.amountToman,
        ...(input.assetInquiryId ? { inquiryId: input.assetInquiryId } : {}),
      };
    }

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
        ...(input.assetInquiryId ? { inquiryId: input.assetInquiryId } : {}),
      };
    } catch (error) {
      await this.markFailed(
        payment,
        error instanceof Error ? error.message : 'ساخت پرداخت در پی‌پینگ ناموفق بود.',
      );
      throw error;
    }
  }

  private async fulfill(
    payment: Payment,
    fields: CallbackFields,
    options: { wallet?: boolean } = {},
  ): Promise<void> {
    const result = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: 'PENDING' },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentCode: fields.paymentCode,
          paymentRefId: fields.paymentRefId ? BigInt(fields.paymentRefId) : null,
        },
      });
      if (claimed.count === 0) return { claimed: false, invoice: null };

      if (options.wallet) {
        await this.wallet.debitTx(tx, {
          userId: payment.userId,
          amountToman: payment.amountToman,
          paymentId: payment.id,
          description: `پرداخت ${purposeLabel(payment.purpose)}`,
        });
      }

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
        case 'VERIFICATION': {
          if (!payment.verificationRequestId) {
            throw new BadRequestException({
              code: 'PAYMENT_INCOMPLETE',
              message: 'اطلاعات سفارش پرداخت کامل نیست.',
            });
          }
          const request = await tx.verificationRequest.findFirst({
            where: { id: payment.verificationRequestId, userId: payment.userId },
            select: { id: true },
          });
          if (!request) {
            throw new NotFoundException({
              code: 'VERIFICATION_NOT_FOUND',
              message: 'درخواست احراز هویت پیدا نشد.',
            });
          }
          await tx.verificationRequest.update({
            where: { id: request.id },
            data: { status: 'PAID' },
          });
          break;
        }
        case 'ASSET_INQUIRY': {
          if (!payment.assetInquiryId) {
            throw new BadRequestException({
              code: 'PAYMENT_INCOMPLETE',
              message: 'اطلاعات سفارش پرداخت کامل نیست.',
            });
          }
          const inquiry = await tx.assetInquiry.findFirst({
            where: { id: payment.assetInquiryId, userId: payment.userId },
            select: { id: true },
          });
          if (!inquiry) {
            throw new NotFoundException({
              code: 'INQUIRY_NOT_FOUND',
              message: 'درخواست استعلام پیدا نشد.',
            });
          }
          await tx.assetInquiry.update({
            where: { id: inquiry.id },
            data: { status: 'PAID' },
          });
          break;
        }
        case 'WALLET_TOPUP': {
          await this.wallet.creditTx(tx, {
            userId: payment.userId,
            amountToman: payment.amountToman,
            paymentId: payment.id,
            description: 'شارژ کیف پول',
          });
          break;
        }
      }

      const invoice = await this.invoices.issueForPaymentTx(tx, payment.id);
      return { claimed: true, invoice };
    });
    if (!result.claimed) return;
    const invoice = result.invoice;

    if (payment.purpose === 'PLAN_UPGRADE') {
      await this.billing.overview(payment.userId);
    }
    if (payment.purpose === 'VERIFICATION' && payment.verificationRequestId) {
      try {
        await this.verifications.processRequest(payment.verificationRequestId);
      } catch (error) {
        this.logger.error(
          `Verification processing failed for ${payment.verificationRequestId}`,
          error as Error,
        );
      }
    }
    if (payment.purpose === 'ASSET_INQUIRY' && payment.assetInquiryId) {
      try {
        await this.account.processInquiry(payment.assetInquiryId);
      } catch (error) {
        this.logger.error(
          `Asset inquiry processing failed for ${payment.assetInquiryId}`,
          error as Error,
        );
      }
    }

    const amount = `${payment.amountToman.toLocaleString('fa-IR')} تومان`;
    const title =
      payment.purpose === 'BOOST'
        ? 'افزایش بازدید فعال شد'
        : payment.purpose === 'WALLET_TOPUP'
          ? 'کیف پول شما شارژ شد'
          : 'پرداخت با موفقیت انجام شد';
    await this.safeNotify({
      userId: payment.userId,
      type: 'PAYMENT_SUCCEEDED',
      title,
      body: `${amount}${invoice ? ` — فاکتور ${invoice.number}` : ''}`,
      link: invoice ? `/dashboard/invoices/${invoice.id}` : (payment.returnPath ?? '/dashboard'),
    });
    await this.safeNotifyAdmins({
      type: 'PAYMENT_SUCCEEDED',
      title: 'پرداخت موفق جدید',
      body: `${amount} — ${purposeLabel(payment.purpose)}`,
      link: invoice ? `/admin/invoices/${invoice.id}` : '/admin/invoices',
    });
  }

  private async markFailed(
    payment: Pick<Payment, 'id' | 'userId' | 'amountToman'>,
    reason: string,
  ): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: { status: 'FAILED', failureReason: reason },
    });
    await this.safeNotify({
      userId: payment.userId,
      type: 'PAYMENT_FAILED',
      title: 'پرداخت ناموفق بود',
      body: reason,
      link: '/dashboard',
    });
  }

  private async noteFailure(
    payment: Pick<Payment, 'id' | 'userId'>,
    reason: string,
  ): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: { failureReason: reason },
    });
    await this.safeNotify({
      userId: payment.userId,
      type: 'PAYMENT_FAILED',
      title: 'وضعیت پرداخت نیاز به بررسی دارد',
      body: reason,
      link: '/dashboard',
    });
  }

  private async safeNotify(input: Parameters<NotificationsService['notify']>[0]): Promise<void> {
    try {
      await this.notifications.notify(input);
    } catch (error) {
      this.logger.warn(`Notification failed for user ${input.userId}: ${String(error)}`);
    }
  }

  private async safeNotifyAdmins(
    input: Parameters<NotificationsService['notifyAdmins']>[0],
  ): Promise<void> {
    try {
      await this.notifications.notifyAdmins(input);
    } catch (error) {
      this.logger.warn(`Admin notification failed: ${String(error)}`);
    }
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

function purposeLabel(purpose: PaymentPurpose): string {
  switch (purpose) {
    case 'PLAN_UPGRADE':
      return 'ارتقای اشتراک';
    case 'PLAN_RENEW':
      return 'تمدید اشتراک';
    case 'BOOST':
      return 'افزایش بازدید';
    case 'VERIFICATION':
      return 'احراز هویت';
    case 'ASSET_INQUIRY':
      return 'استعلام شماره/کارت';
    case 'WALLET_TOPUP':
      return 'شارژ کیف پول';
  }
}
