import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  BoostType,
  InvoiceStatus,
  PaymentPurpose,
  PlanInterval,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BOOST_TYPE_LABELS, INTERVAL_LABELS, PURPOSE_LABELS } from './invoice-labels';

export interface InvoiceListQuery {
  page?: number;
  pageSize?: number;
  status?: InvoiceStatus;
  purpose?: PaymentPurpose;
  search?: string;
}

interface InvoiceContent {
  title: string;
  description: string | null;
  items: {
    title: string;
    description: string | null;
    quantity: number;
    unitPriceToman: number;
    totalToman: number;
  }[];
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const invoiceInclude = {
  items: { orderBy: { id: 'asc' } },
  user: { select: { id: true, displayName: true, phone: true, email: true } },
  payment: {
    select: {
      id: true,
      purpose: true,
      status: true,
      paymentCode: true,
      paidAt: true,
    },
  },
} as const;

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Issues the invoice for a paid payment inside the caller transaction.
   * Idempotent: a payment already invoiced returns the existing invoice.
   */
  async issueForPaymentTx(
    tx: Prisma.TransactionClient,
    paymentId: string,
  ): Promise<{ id: string; number: string } | null> {
    const existing = await tx.invoice.findUnique({
      where: { paymentId },
      select: { id: true, number: true },
    });
    if (existing) return existing;

    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        user: { select: { displayName: true, phone: true, email: true } },
        plan: { select: { name: true, description: true } },
      },
    });
    if (!payment || payment.status !== 'PAID') return null;

    const content = await this.buildContent(tx, payment);
    const number = await this.nextNumber(tx);

    const invoice = await tx.invoice.create({
      data: {
        number,
        userId: payment.userId,
        paymentId: payment.id,
        status: 'ISSUED',
        purpose: payment.purpose,
        title: content.title,
        description: content.description,
        subtotalToman: payment.amountToman,
        discountToman: 0,
        taxToman: 0,
        totalToman: payment.amountToman,
        buyerName: payment.user.displayName ?? payment.user.phone ?? payment.user.email ?? 'کاربر',
        buyerPhone: payment.user.phone,
        buyerEmail: payment.user.email,
        paidAt: payment.paidAt,
        items: { create: content.items },
      },
      select: { id: true, number: true },
    });

    return invoice;
  }

  async listForUser(userId: string, query: InvoiceListQuery) {
    return this.list({ ...query, userId });
  }

  async getForUser(userId: string, invoiceId: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, userId },
      include: invoiceInclude,
    });
    if (!invoice) {
      throw new NotFoundException({ code: 'INVOICE_NOT_FOUND', message: 'فاکتور پیدا نشد.' });
    }
    return this.present(invoice);
  }

  async listAll(query: InvoiceListQuery) {
    return this.list(query);
  }

  async getAny(invoiceId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: invoiceInclude,
    });
    if (!invoice) {
      throw new NotFoundException({ code: 'INVOICE_NOT_FOUND', message: 'فاکتور پیدا نشد.' });
    }
    return this.present(invoice);
  }

  /** Issues invoices for paid payments that were completed before invoicing existed. */
  async backfill() {
    const payments = await this.prisma.payment.findMany({
      where: { status: 'PAID', invoice: null },
      select: { id: true, userId: true },
      orderBy: { paidAt: 'asc' },
    });

    let created = 0;
    for (const payment of payments) {
      const issued = await this.prisma.$transaction((tx) => this.issueForPaymentTx(tx, payment.id));
      if (issued) {
        created += 1;
        await this.notifications.notify({
          userId: payment.userId,
          type: 'INVOICE_ISSUED',
          title: 'فاکتور شما صادر شد',
          body: `فاکتور ${issued.number}`,
          link: `/dashboard/invoices/${issued.id}`,
        });
      }
    }

    return { scanned: payments.length, created };
  }

  private async list(query: InvoiceListQuery & { userId?: string }) {
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const pageSize = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Math.floor(query.pageSize ?? DEFAULT_PAGE_SIZE)),
    );
    const search = query.search?.trim();

    const where: Prisma.InvoiceWhereInput = {
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.purpose ? { purpose: query.purpose } : {}),
      ...(search
        ? {
            OR: [
              { number: { contains: search, mode: 'insensitive' } },
              { buyerName: { contains: search, mode: 'insensitive' } },
              { buyerPhone: { contains: search } },
              { buyerEmail: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.findMany({
        where,
        orderBy: { issuedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          number: true,
          status: true,
          purpose: true,
          title: true,
          totalToman: true,
          buyerName: true,
          buyerPhone: true,
          issuedAt: true,
          paidAt: true,
          user: { select: { id: true, displayName: true, phone: true, email: true } },
        },
      }),
    ]);

    return {
      items: rows.map((row) => ({
        ...row,
        purposeLabel: PURPOSE_LABELS[row.purpose],
      })),
      total,
      page,
      pageSize,
    };
  }

  private async buildContent(
    tx: Prisma.TransactionClient,
    payment: {
      purpose: PaymentPurpose;
      amountToman: number;
      planId: string | null;
      interval: PlanInterval | null;
      boostBusinessId: string | null;
      boostType: BoostType | null;
      boostDays: number | null;
      verificationRequestId: string | null;
      plan: { name: string; description: string | null } | null;
    },
  ): Promise<InvoiceContent> {
    if (payment.purpose === 'BOOST') {
      const business = payment.boostBusinessId
        ? await tx.business.findUnique({
            where: { id: payment.boostBusinessId },
            select: { name: true },
          })
        : null;
      const typeLabel = payment.boostType ? BOOST_TYPE_LABELS[payment.boostType] : 'افزایش بازدید';
      const days = payment.boostDays ?? 1;
      const businessName = business?.name ?? 'کسب‌وکار';
      return {
        title: `${typeLabel} — ${businessName}`,
        description: `مدت ${days} روز`,
        items: [
          {
            title: `${typeLabel} ${businessName}`,
            description: `مدت ${days} روز`,
            quantity: days,
            unitPriceToman: Math.round(payment.amountToman / days),
            totalToman: payment.amountToman,
          },
        ],
      };
    }

    if (payment.purpose === 'VERIFICATION') {
      const request = payment.verificationRequestId
        ? await tx.verificationRequest.findUnique({
            where: { id: payment.verificationRequestId },
            include: {
              steps: { orderBy: { sortOrder: 'asc' }, include: { inquiryService: true } },
            },
          })
        : null;
      const typeLabel =
        request?.type === 'BLUE_TICK'
          ? 'تیک آبی'
          : request?.type === 'WHITE_TICK'
            ? 'تیک سفید'
            : 'احراز هویت';
      const steps = request?.steps ?? [];
      return {
        title: `احراز هویت — ${typeLabel}`,
        description: `${steps.length} مرحله استعلام`,
        items: steps.map((step) => ({
          title: step.inquiryService.title,
          description: step.inquiryService.description,
          quantity: 1,
          unitPriceToman: step.priceToman,
          totalToman: step.priceToman,
        })),
      };
    }

    if (payment.purpose === 'WALLET_TOPUP') {
      return {
        title: 'شارژ کیف پول',
        description: 'افزایش موجودی کیف پول کاربر',
        items: [
          {
            title: 'شارژ کیف پول',
            description: null,
            quantity: 1,
            unitPriceToman: payment.amountToman,
            totalToman: payment.amountToman,
          },
        ],
      };
    }

    const plan = payment.plan;
    const planName = plan?.name ?? 'طرح اشتراک';
    const intervalLabel = payment.interval ? INTERVAL_LABELS[payment.interval] : 'یک‌ماهه';
    const title =
      payment.purpose === 'PLAN_RENEW'
        ? `تمدید اشتراک ${planName}`
        : `ارتقای اشتراک به ${planName}`;

    return {
      title,
      description: `دوره ${intervalLabel}`,
      items: [
        {
          title: `${planName} — دوره ${intervalLabel}`,
          description: plan?.description ?? null,
          quantity: 1,
          unitPriceToman: payment.amountToman,
          totalToman: payment.amountToman,
        },
      ],
    };
  }

  private async nextNumber(tx: Prisma.TransactionClient): Promise<string> {
    const rows = await tx.$queryRaw<{ next: bigint }[]>`
      SELECT nextval('invoice_number_seq') AS next
    `;
    const next = rows[0]?.next ?? 1001n;
    return `SC-${next.toString().padStart(6, '0')}`;
  }

  private present(invoice: Prisma.InvoiceGetPayload<{ include: typeof invoiceInclude }>) {
    return {
      ...invoice,
      purposeLabel: PURPOSE_LABELS[invoice.purpose],
    };
  }
}
