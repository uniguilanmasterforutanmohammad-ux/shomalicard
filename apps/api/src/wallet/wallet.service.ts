import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma, WalletTransactionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_WALLET_SETTINGS,
  WALLET_SETTINGS_KEY,
  normalizeWalletSettings,
  type WalletSettings,
} from './wallet-settings';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export interface WalletTransactionQuery {
  page?: number;
  pageSize?: number;
  type?: WalletTransactionType;
}

export interface AdminWalletAccountQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface AdminWalletTransactionQuery extends WalletTransactionQuery {
  userId?: string;
  search?: string;
}

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  async settings(): Promise<WalletSettings> {
    const setting = await this.prisma.adminSetting.findUnique({
      where: { key: WALLET_SETTINGS_KEY },
      select: { value: true },
    });
    return setting ? normalizeWalletSettings(setting.value) : DEFAULT_WALLET_SETTINGS;
  }

  async saveSettings(value: WalletSettings): Promise<WalletSettings> {
    const normalized = normalizeWalletSettings(value);
    await this.prisma.adminSetting.upsert({
      where: { key: WALLET_SETTINGS_KEY },
      create: { key: WALLET_SETTINGS_KEY, value: normalized as never },
      update: { value: normalized as never },
    });
    return normalized;
  }

  async balance(userId: string): Promise<number> {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
      select: { balanceToman: true },
    });
    return wallet?.balanceToman ?? 0;
  }

  async overview(userId: string) {
    const [wallet, settings, transactions] = await Promise.all([
      this.prisma.wallet.findUnique({ where: { userId } }),
      this.settings(),
      this.prisma.walletTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: transactionSelect,
      }),
    ]);

    return {
      balanceToman: wallet?.balanceToman ?? 0,
      settings,
      transactions: transactions.map(presentTransaction),
    };
  }

  async listTransactions(userId: string, query: WalletTransactionQuery) {
    const { page, pageSize } = paginate(query);
    const where: Prisma.WalletTransactionWhereInput = {
      userId,
      ...(query.type ? { type: query.type } : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.walletTransaction.count({ where }),
      this.prisma.walletTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: transactionSelect,
      }),
    ]);

    return { items: rows.map(presentTransaction), total, page, pageSize };
  }

  async adminAccounts(query: AdminWalletAccountQuery) {
    const { page, pageSize } = paginate(query);
    const search = query.search?.trim();
    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { displayName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search } },
          ],
        }
      : {};

    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          displayName: true,
          phone: true,
          email: true,
          role: true,
          createdAt: true,
          wallet: { select: { balanceToman: true, updatedAt: true } },
        },
      }),
    ]);

    return {
      items: rows.map((row) => ({
        userId: row.id,
        displayName: row.displayName,
        phone: row.phone,
        email: row.email,
        role: row.role,
        createdAt: row.createdAt,
        balanceToman: row.wallet?.balanceToman ?? 0,
        updatedAt: row.wallet?.updatedAt ?? null,
      })),
      total,
      page,
      pageSize,
    };
  }

  async adminTransactions(query: AdminWalletTransactionQuery) {
    const { page, pageSize } = paginate(query);
    const search = query.search?.trim();
    const where: Prisma.WalletTransactionWhereInput = {
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(search
        ? {
            OR: [
              { description: { contains: search, mode: 'insensitive' } },
              { user: { displayName: { contains: search, mode: 'insensitive' } } },
              { user: { phone: { contains: search } } },
              { user: { email: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.walletTransaction.count({ where }),
      this.prisma.walletTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          ...transactionSelect,
          user: { select: { id: true, displayName: true, phone: true, email: true } },
        },
      }),
    ]);

    return {
      items: rows.map((row) => ({
        ...presentTransaction(row),
        user: row.user,
      })),
      total,
      page,
      pageSize,
    };
  }

  /** Credits the wallet inside a transaction and records the ledger entry. */
  async creditTx(
    tx: Prisma.TransactionClient,
    input: {
      userId: string;
      amountToman: number;
      paymentId?: string;
      description?: string;
      referenceType?: string;
      referenceId?: string;
      type?: WalletTransactionType;
    },
  ): Promise<number> {
    if (input.amountToman <= 0) {
      throw new BadRequestException({
        code: 'WALLET_INVALID_AMOUNT',
        message: 'مبلغ شارژ کیف پول باید بیشتر از صفر باشد.',
      });
    }

    const wallet = await tx.wallet.upsert({
      where: { userId: input.userId },
      create: { userId: input.userId },
      update: {},
      select: { id: true },
    });
    const updated = await tx.wallet.update({
      where: { id: wallet.id },
      data: { balanceToman: { increment: input.amountToman } },
      select: { balanceToman: true },
    });

    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        userId: input.userId,
        type: input.type ?? 'TOPUP',
        amountToman: input.amountToman,
        balanceAfterToman: updated.balanceToman,
        description: input.description ?? null,
        paymentId: input.paymentId ?? null,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
      },
    });

    return updated.balanceToman;
  }

  /** Debits the wallet atomically; throws when the balance is insufficient. */
  async debitTx(
    tx: Prisma.TransactionClient,
    input: {
      userId: string;
      amountToman: number;
      paymentId?: string;
      description?: string;
      referenceType?: string;
      referenceId?: string;
    },
  ): Promise<number> {
    if (input.amountToman <= 0) {
      throw new BadRequestException({
        code: 'WALLET_INVALID_AMOUNT',
        message: 'مبلغ پرداخت کیف پول باید بیشتر از صفر باشد.',
      });
    }

    const wallet = await tx.wallet.findUnique({
      where: { userId: input.userId },
      select: { id: true },
    });
    if (!wallet) {
      throw new BadRequestException({
        code: 'WALLET_INSUFFICIENT',
        message: 'موجودی کیف پول کافی نیست.',
      });
    }

    const debited = await tx.wallet.updateMany({
      where: { id: wallet.id, balanceToman: { gte: input.amountToman } },
      data: { balanceToman: { decrement: input.amountToman } },
    });
    if (debited.count === 0) {
      throw new BadRequestException({
        code: 'WALLET_INSUFFICIENT',
        message: 'موجودی کیف پول کافی نیست.',
      });
    }

    const updated = await tx.wallet.findUniqueOrThrow({
      where: { id: wallet.id },
      select: { balanceToman: true },
    });

    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        userId: input.userId,
        type: 'PAYMENT',
        amountToman: -input.amountToman,
        balanceAfterToman: updated.balanceToman,
        description: input.description ?? null,
        paymentId: input.paymentId ?? null,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
      },
    });

    return updated.balanceToman;
  }
}

const transactionSelect = {
  id: true,
  type: true,
  amountToman: true,
  balanceAfterToman: true,
  description: true,
  paymentId: true,
  referenceType: true,
  referenceId: true,
  createdAt: true,
} as const;

function presentTransaction(row: {
  id: string;
  type: WalletTransactionType;
  amountToman: number;
  balanceAfterToman: number;
  description: string | null;
  paymentId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: Date;
}) {
  return { ...row };
}

function paginate(query: { page?: number; pageSize?: number }) {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(query.pageSize ?? DEFAULT_PAGE_SIZE)),
  );
  return { page, pageSize };
}
