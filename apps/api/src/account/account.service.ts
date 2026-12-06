import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { Prisma, type AssetInquiry, type InquiryService } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  fieldSemantic,
  parseFields,
  providerValueFor,
  toEnglishDigits,
} from '../inquiries/inquiry-fields';
import {
  InquiryProviderClient,
  type InquiryCallResult,
} from '../inquiries/inquiry-provider.client';
import { VerificationService } from '../inquiries/verification.service';
import type { AddBankCardDto, AddPhoneDto } from './dto/asset-inquiry.dto';

interface VerifiedIdentity {
  nationalCode: string;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
}

const SHAHKAR_TARGETS = [
  { provider: 'ZOHAL' as const, code: '/api/v0/services/inquiry/shahkar' },
  { provider: 'API_IR' as const, code: 'Shahkar' },
];
const CARD_INQUIRY_TARGETS = [
  { provider: 'ZOHAL' as const, code: '/api/v0/services/inquiry/card_inquiry' },
];
const CARD_TO_SHEBA_TARGETS = [
  { provider: 'ZOHAL' as const, code: '/api/v0/services/inquiry/card_to_iban' },
];

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: InquiryProviderClient,
    private readonly verifications: VerificationService,
    private readonly notifications: NotificationsService,
    @Inject(forwardRef(() => PaymentsService))
    private readonly payments: PaymentsService,
  ) {}

  async overview(userId: string) {
    const [phones, bankCards, identity] = await Promise.all([
      this.prisma.userPhone.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.userBankCard.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      this.verifications.profile(userId),
    ]);
    return { phones, bankCards, identity };
  }

  async getInquiry(userId: string, id: string) {
    const inquiry = await this.prisma.assetInquiry.findFirst({ where: { id, userId } });
    if (!inquiry) {
      throw new NotFoundException({ code: 'INQUIRY_NOT_FOUND', message: 'استعلام پیدا نشد.' });
    }
    // Self-heal: if the post-payment hook did not run (or a worker died), the
    // polling client kicks the inquiry off here so it never stays stuck.
    if (inquiry.status === 'PAID' || inquiry.status === 'PROCESSING') {
      void this.processInquiry(id);
    }
    return this.presentInquiry(inquiry);
  }

  async prices() {
    try {
      const [shahkar, card, sheba] = await Promise.all([
        this.resolveService(SHAHKAR_TARGETS, 'ZOHAL', 'shahkar'),
        this.resolveService(CARD_INQUIRY_TARGETS, 'ZOHAL', 'card_inquiry'),
        this.resolveService(CARD_TO_SHEBA_TARGETS, 'ZOHAL', 'card_to_iban'),
      ]);
      return {
        phone: shahkar.priceToman,
        bankCard: card.priceToman + sheba.priceToman,
      };
    } catch {
      return { phone: null, bankCard: null };
    }
  }

  async checkoutPhone(userId: string, dto: AddPhoneDto) {
    const phone = normalizeMobile(dto.phone);
    if (!/^09\d{9}$/.test(phone)) {
      throw new BadRequestException({
        code: 'INVALID_PHONE',
        message: 'شماره موبایل معتبر نیست. نمونه: 09123456789',
      });
    }
    const identity = await this.requireIdentity(userId);

    const existing = await this.prisma.userPhone.findFirst({ where: { userId, phone } });
    if (existing) {
      throw new ConflictException({
        code: 'PHONE_ALREADY_VERIFIED',
        message: 'این شماره قبلاً تأیید و ذخیره شده است.',
      });
    }

    const service = await this.resolveService(SHAHKAR_TARGETS, 'ZOHAL', 'shahkar');
    const inquiry = await this.prisma.assetInquiry.create({
      data: {
        userId,
        kind: 'PHONE',
        status: 'AWAITING_PAYMENT',
        phone,
        priceToman: service.priceToman,
        input: { nationalId: identity.nationalCode, mobile: phone } as Prisma.InputJsonValue,
      },
    });
    return this.startCheckout(inquiry, 'استعلام و ثبت شماره موبایل', dto.useWallet);
  }

  async checkoutBankCard(userId: string, dto: AddBankCardDto) {
    const cardNumber = normalizeCard(dto.cardNumber);
    if (!/^\d{16}$/.test(cardNumber)) {
      throw new BadRequestException({
        code: 'INVALID_CARD',
        message: 'شماره کارت باید ۱۶ رقم باشد.',
      });
    }
    const identity = await this.requireIdentity(userId, true);
    if (!identity.fullName) {
      throw new BadRequestException({
        code: 'IDENTITY_NAME_REQUIRED',
        message: 'نام و نام خانوادگی شما از استعلام هویت در دسترس نیست.',
      });
    }

    const existing = await this.prisma.userBankCard.findFirst({
      where: { userId, cardNumber },
    });
    if (existing) {
      throw new ConflictException({
        code: 'CARD_ALREADY_VERIFIED',
        message: 'این کارت قبلاً تأیید و ذخیره شده است.',
      });
    }

    const [cardService, shebaService] = await Promise.all([
      this.resolveService(CARD_INQUIRY_TARGETS, 'ZOHAL', 'card_inquiry'),
      this.resolveService(CARD_TO_SHEBA_TARGETS, 'ZOHAL', 'card_to_iban'),
    ]);
    const inquiry = await this.prisma.assetInquiry.create({
      data: {
        userId,
        kind: 'BANK_CARD',
        status: 'AWAITING_PAYMENT',
        cardNumber,
        priceToman: cardService.priceToman + shebaService.priceToman,
        input: { card: cardNumber } as Prisma.InputJsonValue,
      },
    });
    return this.startCheckout(inquiry, 'استعلام و ثبت کارت بانکی', dto.useWallet);
  }

  private async startCheckout(inquiry: AssetInquiry, description: string, useWallet?: boolean) {
    if (inquiry.priceToman <= 0) {
      await this.prisma.assetInquiry.update({
        where: { id: inquiry.id },
        data: { status: 'PAID' },
      });
      void this.processInquiry(inquiry.id);
      return { applied: true as const, inquiryId: inquiry.id };
    }

    return this.payments.checkoutAssetInquiry({
      userId: inquiry.userId,
      inquiryId: inquiry.id,
      amountToman: inquiry.priceToman,
      useWallet,
      returnPath: '/dashboard/profile',
      description,
    });
  }

  /** Runs the paid inquiry and stores the verified asset on success. */
  async processInquiry(id: string): Promise<void> {
    const inquiry = await this.prisma.assetInquiry.findUnique({ where: { id } });
    if (!inquiry) return;
    const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
    const claimed = await this.prisma.assetInquiry.updateMany({
      where: {
        id,
        OR: [{ status: 'PAID' }, { status: 'PROCESSING', updatedAt: { lt: staleBefore } }],
      },
      data: { status: 'PROCESSING', error: null },
    });
    if (claimed.count === 0) return;

    try {
      if (inquiry.kind === 'PHONE') {
        await this.processPhone(inquiry);
      } else {
        await this.processBankCard(inquiry);
      }
      await this.prisma.assetInquiry.update({
        where: { id },
        data: { status: 'COMPLETED', error: null },
      });
      await this.notify(
        inquiry,
        'ثبت شماره موبایل انجام شد',
        inquiry.kind === 'PHONE'
          ? `شماره ${inquiry.phone} تأیید و در پروفایل شما ذخیره شد.`
          : 'کارت بانکی شما تأیید و در پروفایل ذخیره شد.',
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'استعلام ناموفق بود.';
      this.logger.warn(`Asset inquiry ${id} failed: ${message}`);
      await this.prisma.assetInquiry.update({
        where: { id },
        data: { status: 'FAILED', error: message },
      });
      await this.notify(inquiry, 'استعلام ناموفق بود', message);
    }
  }

  private async processPhone(inquiry: AssetInquiry): Promise<void> {
    const identity = await this.requireIdentity(inquiry.userId);
    const service = await this.resolveService(SHAHKAR_TARGETS, 'ZOHAL', 'shahkar');
    const input = buildInput(service, {
      nationalId: identity.nationalCode,
      mobile: inquiry.phone,
    });
    const outcome = await this.callProvider(inquiry.userId, service, input);
    if (!outcome.ok) throw new Error(outcome.error ?? 'استعلام شاهکار ناموفق بود.');

    const returnedNationalCode = extractNationalCode(outcome.data);
    const matched = extractMatched(outcome.data);
    if (matched === false) {
      throw new Error('شماره موبایل با کد ملی شما مطابقت ندارد.');
    }
    if (returnedNationalCode && returnedNationalCode !== identity.nationalCode) {
      throw new Error('کد ملی بازگشتی از استعلام با کد ملی تأییدشده شما یکسان نیست.');
    }
    if (!inquiry.phone) throw new Error('شماره موبایل در درخواست موجود نیست.');

    await this.prisma.userPhone.upsert({
      where: { userId_phone: { userId: inquiry.userId, phone: inquiry.phone } },
      create: { userId: inquiry.userId, phone: inquiry.phone },
      update: { verifiedAt: new Date() },
    });
    await this.prisma.assetInquiry.update({
      where: { id: inquiry.id },
      data: { result: outcome.data as Prisma.InputJsonValue },
    });
  }

  private async processBankCard(inquiry: AssetInquiry): Promise<void> {
    const identity = await this.requireIdentity(inquiry.userId, true);
    if (!inquiry.cardNumber) throw new Error('شماره کارت در درخواست موجود نیست.');

    const cardService = await this.resolveService(CARD_INQUIRY_TARGETS, 'ZOHAL', 'card_inquiry');
    const cardInput = buildInput(cardService, { card: inquiry.cardNumber });
    const cardOutcome = await this.callProvider(inquiry.userId, cardService, cardInput);
    if (!cardOutcome.ok) throw new Error(cardOutcome.error ?? 'استعلام کارت بانکی ناموفق بود.');

    const holderName = extractHolderName(cardOutcome.data);
    if (!holderName) {
      throw new Error('نام صاحب کارت از استعلام دریافت نشد و تطبیق هویت ممکن نیست.');
    }
    if (!namesMatch(holderName, identity.fullName)) {
      throw new Error('نام صاحب کارت با نام تأییدشده شما یکسان نیست.');
    }

    const shebaService = await this.resolveService(CARD_TO_SHEBA_TARGETS, 'ZOHAL', 'card_to_iban');
    const shebaInput = buildInput(shebaService, { card: inquiry.cardNumber });
    const shebaOutcome = await this.callProvider(inquiry.userId, shebaService, shebaInput);
    if (!shebaOutcome.ok) throw new Error(shebaOutcome.error ?? 'تبدیل کارت به شبا ناموفق بود.');

    const sheba = extractSheba(shebaOutcome.data) ?? extractSheba(cardOutcome.data);
    const bankName = extractBankName(cardOutcome.data) ?? extractBankName(shebaOutcome.data);

    await this.prisma.userBankCard.upsert({
      where: {
        userId_cardNumber: { userId: inquiry.userId, cardNumber: inquiry.cardNumber },
      },
      create: {
        userId: inquiry.userId,
        cardNumber: inquiry.cardNumber,
        holderName,
        sheba,
        bankName,
      },
      update: { holderName, sheba, bankName, verifiedAt: new Date() },
    });
    await this.prisma.assetInquiry.update({
      where: { id: inquiry.id },
      data: {
        result: {
          card: cardOutcome.data,
          sheba: shebaOutcome.data,
        } as Prisma.InputJsonValue,
      },
    });
  }

  private async callProvider(
    userId: string,
    service: InquiryService,
    input: Record<string, unknown>,
  ): Promise<InquiryCallResult> {
    let outcome: InquiryCallResult;
    try {
      outcome = await this.provider.call(service.provider, service.code, input);
    } catch (error) {
      outcome = {
        ok: false,
        data: null,
        error: error instanceof Error ? error.message : 'استعلام ناموفق بود.',
        status: 0,
        failureKind: 'TECHNICAL',
      };
    }

    await this.prisma.inquiryResult.create({
      data: {
        userId,
        inquiryServiceId: service.id,
        provider: service.provider,
        code: service.code,
        input: input as Prisma.InputJsonValue,
        result:
          outcome.data === null || outcome.data === undefined
            ? Prisma.JsonNull
            : (outcome.data as Prisma.InputJsonValue),
        success: outcome.ok,
        failureKind: outcome.ok ? null : (outcome.failureKind ?? 'TECHNICAL'),
        error: outcome.ok ? null : (outcome.error ?? null),
      },
    });
    return outcome;
  }

  private async requireIdentity(userId: string, requireName = false): Promise<VerifiedIdentity> {
    const identity = await this.verifications.profile(userId);
    if (!identity?.nationalCode) {
      throw new BadRequestException({
        code: 'IDENTITY_REQUIRED',
        message: 'ابتدا احراز هویت (استعلام کد ملی) را تکمیل کنید تا استعلام انجام شود.',
      });
    }
    if (requireName && !identity.fullName) {
      throw new BadRequestException({
        code: 'IDENTITY_NAME_REQUIRED',
        message: 'نام و نام خانوادگی شما از استعلام هویت در دسترس نیست.',
      });
    }
    return {
      nationalCode: identity.nationalCode,
      fullName: identity.fullName,
      firstName: identity.firstName,
      lastName: identity.lastName,
    };
  }

  private async resolveService(
    targets: { provider: 'ZOHAL' | 'API_IR'; code: string }[],
    fallbackProvider: 'ZOHAL' | 'API_IR',
    fallbackContains: string,
  ): Promise<InquiryService> {
    for (const target of targets) {
      const service = await this.prisma.inquiryService.findFirst({
        where: { isActive: true, provider: target.provider, code: target.code },
      });
      if (service) return service;
    }
    const service = await this.prisma.inquiryService.findFirst({
      where: {
        isActive: true,
        provider: fallbackProvider,
        code: { contains: fallbackContains, mode: 'insensitive' },
      },
      orderBy: { sortOrder: 'asc' },
    });
    if (!service) {
      throw new BadRequestException({
        code: 'INQUIRY_SERVICE_MISSING',
        message: 'سرویس استعلام لازم پیکربندی نشده است. با پشتیبانی تماس بگیرید.',
      });
    }
    return service;
  }

  private async notify(inquiry: AssetInquiry, title: string, body: string) {
    try {
      await this.notifications.notify({
        userId: inquiry.userId,
        type: 'SYSTEM',
        title,
        body,
        link: '/dashboard/profile',
      });
    } catch (error) {
      this.logger.warn(`Asset inquiry notification failed: ${String(error)}`);
    }
  }

  private presentInquiry(inquiry: AssetInquiry) {
    return {
      id: inquiry.id,
      kind: inquiry.kind,
      status: inquiry.status,
      phone: inquiry.phone,
      cardNumber: inquiry.cardNumber,
      priceToman: inquiry.priceToman,
      error: inquiry.error,
      createdAt: inquiry.createdAt,
      updatedAt: inquiry.updatedAt,
    };
  }
}

function buildInput(
  service: InquiryService,
  values: Record<string, unknown>,
): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const field of parseFields(service.fields)) {
    const semantic = fieldSemantic(field);
    let value = values[semantic];
    if (value === undefined) {
      if (field.type === 'boolean') value = false;
      else if (field.type === 'select') value = field.options?.[0]?.value;
    }
    if (value !== undefined) output[field.key] = providerValueFor(field, value);
  }
  return output;
}

function normalizeMobile(value: string): string {
  return toEnglishDigits(value).replace(/\s+/g, '').replace(/^\+98/, '0').replace(/\D/g, '');
}

function normalizeCard(value: string): string {
  return toEnglishDigits(value).replace(/\D/g, '');
}

function normalizeName(value: string): string {
  return value
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200e\u200f]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function namesMatch(holderName: string, identityName: string | null): boolean {
  if (!identityName) return false;
  const holder = normalizeName(holderName);
  const identity = normalizeName(identityName);
  if (!holder || !identity) return false;
  return holder === identity || holder.includes(identity) || identity.includes(holder);
}

function deepFindString(value: unknown, keys: string[]): string | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = deepFindString(item, keys);
      if (found) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const candidate = record[key];
    if (typeof candidate === 'string' && candidate.trim() !== '') return candidate.trim();
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return String(candidate);
  }
  for (const nested of Object.values(record)) {
    const found = deepFindString(nested, keys);
    if (found) return found;
  }
  return null;
}

function deepFindBoolean(value: unknown, keys: string[]): boolean | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = deepFindBoolean(item, keys);
      if (found !== null) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    if (typeof record[key] === 'boolean') return record[key] as boolean;
  }
  for (const nested of Object.values(record)) {
    const found = deepFindBoolean(nested, keys);
    if (found !== null) return found;
  }
  return null;
}

function extractNationalCode(data: unknown): string | null {
  const value = deepFindString(data, [
    'national_code',
    'nationalCode',
    'national_id',
    'nationalId',
  ]);
  return value ? value.replace(/\D/g, '') : null;
}

function extractMatched(data: unknown): boolean | null {
  return deepFindBoolean(data, ['matched', 'is_matched', 'isMatched']);
}

function extractHolderName(data: unknown): string | null {
  const full = deepFindString(data, [
    'holder_name',
    'holderName',
    'card_holder',
    'cardHolder',
    'owner_name',
    'ownerName',
    'full_name',
    'fullName',
    'name',
  ]);
  if (full) return full;
  const first = deepFindString(data, ['first_name', 'firstName']);
  const last = deepFindString(data, ['last_name', 'lastName', 'family']);
  const combined = [first, last].filter(Boolean).join(' ').trim();
  return combined || null;
}

function extractSheba(data: unknown): string | null {
  const value = deepFindString(data, ['iban', 'IBAN', 'sheba', 'shaba', 'account_iban']);
  if (!value) return null;
  return value.toUpperCase().replace(/\s/g, '');
}

function extractBankName(data: unknown): string | null {
  return deepFindString(data, ['bank_name', 'bankName', 'bank']);
}
