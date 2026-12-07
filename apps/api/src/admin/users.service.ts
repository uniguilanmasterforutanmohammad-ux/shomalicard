import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import type { UpdateUserDto } from './dto/update-user.dto';
import type { UserQueryDto } from './dto/user-query.dto';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const userSummarySelect = {
  id: true,
  displayName: true,
  phone: true,
  email: true,
  role: true,
  isActive: true,
  phoneVerifiedAt: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(query: UserQueryDto) {
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const pageSize = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Math.floor(query.pageSize ?? DEFAULT_PAGE_SIZE)),
    );
    const search = query.search?.trim();
    const now = new Date();

    const or: Prisma.UserWhereInput[] = [];
    if (search) {
      or.push(
        { displayName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      );
    }

    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.status === 'active'
        ? { isActive: true }
        : query.status === 'inactive'
          ? { isActive: false }
          : {}),
      ...(or.length > 0 ? { OR: or } : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          ...userSummarySelect,
          _count: {
            select: { businesses: true, payments: true, invoices: true, tickets: true },
          },
          subscriptions: {
            where: { status: { in: ['ACTIVE', 'TRIALING', 'CANCELED'] } },
            orderBy: { currentPeriodEnd: 'desc' },
            take: 1,
            select: {
              id: true,
              status: true,
              interval: true,
              currentPeriodEnd: true,
              plan: { select: { id: true, code: true, name: true } },
            },
          },
        },
      }),
    ]);

    const paidByUser = await this.prisma.payment.groupBy({
      by: ['userId'],
      where: { userId: { in: rows.map((row) => row.id) }, status: 'PAID' },
      _sum: { amountToman: true },
    });
    const paidMap = new Map(paidByUser.map((row) => [row.userId, row._sum.amountToman ?? 0]));

    return {
      items: rows.map(({ _count, subscriptions, ...row }) => {
        const subscription = subscriptions[0] ?? null;
        return {
          ...row,
          counts: _count,
          subscription,
          totalPaidToman: paidMap.get(row.id) ?? 0,
          subscriptionActive:
            subscription != null &&
            ['ACTIVE', 'TRIALING'].includes(subscription.status) &&
            subscription.currentPeriodEnd > now,
        };
      }),
      total,
      page,
      pageSize,
    };
  }

  async detail(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...userSummarySelect,
        _count: {
          select: {
            businesses: true,
            subscriptions: true,
            reviews: true,
            tickets: true,
            payments: true,
            invoices: true,
            notifications: true,
            usageRecords: true,
            refreshSessions: true,
            verificationRequests: true,
            inquiryResults: true,
            assetInquiries: true,
          },
        },
      },
    });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'حساب کاربری پیدا نشد.' });
    }
    const { _count, ...profile } = user;

    const now = new Date();
    const [
      businesses,
      subscriptions,
      payments,
      invoices,
      tickets,
      reviews,
      conversation,
      usage,
      sessions,
      notifications,
      paidAggregate,
      paidPayments,
      publishedBusinesses,
      openTickets,
      unreadNotifications,
      activeBoosts,
      verificationRequests,
      inquiryResults,
      assetInquiries,
      wallet,
      walletTransactions,
      phones,
      bankCards,
    ] = await Promise.all([
      this.prisma.business.findMany({
        where: { ownerId: userId },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          publishedAt: true,
          createdAt: true,
          updatedAt: true,
          city: { select: { name: true } },
          category: { select: { name: true } },
          _count: { select: { media: true, reviews: true, boosts: true } },
        },
      }),
      this.prisma.subscription.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          interval: true,
          priceToman: true,
          currentPeriodStart: true,
          currentPeriodEnd: true,
          cancelAtPeriodEnd: true,
          createdAt: true,
          plan: { select: { id: true, code: true, name: true } },
        },
      }),
      this.prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          purpose: true,
          status: true,
          amountToman: true,
          paidAt: true,
          createdAt: true,
          failureReason: true,
          plan: { select: { name: true } },
          invoice: { select: { id: true, number: true, status: true } },
        },
      }),
      this.prisma.invoice.findMany({
        where: { userId },
        orderBy: { issuedAt: 'desc' },
        select: {
          id: true,
          number: true,
          status: true,
          purpose: true,
          title: true,
          totalToman: true,
          issuedAt: true,
        },
      }),
      this.prisma.ticket.findMany({
        where: { userId },
        orderBy: { lastMessageAt: 'desc' },
        take: 10,
        select: {
          id: true,
          subject: true,
          status: true,
          priority: true,
          category: true,
          lastMessageAt: true,
          createdAt: true,
          _count: { select: { messages: true } },
        },
      }),
      this.prisma.review.findMany({
        where: { authorId: userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          rating: true,
          comment: true,
          status: true,
          createdAt: true,
          business: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.chatConversation.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          lastMessageAt: true,
          lastMessagePreview: true,
          createdAt: true,
          _count: { select: { messages: true } },
        },
      }),
      this.prisma.usageRecord.groupBy({
        by: ['metric'],
        where: { userId },
        _sum: { quantity: true },
      }),
      this.prisma.refreshSession.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          userAgent: true,
          ip: true,
          createdAt: true,
          expiresAt: true,
          revokedAt: true,
        },
      }),
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, type: true, title: true, readAt: true, createdAt: true },
      }),
      this.prisma.payment.aggregate({
        where: { userId, status: 'PAID' },
        _sum: { amountToman: true },
      }),
      this.prisma.payment.count({ where: { userId, status: 'PAID' } }),
      this.prisma.business.count({ where: { ownerId: userId, status: 'PUBLISHED' } }),
      this.prisma.ticket.count({
        where: { userId, status: { in: ['OPEN', 'PENDING'] } },
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
      this.prisma.businessBoost.count({
        where: { business: { ownerId: userId }, endsAt: { gt: now } },
      }),
      this.prisma.verificationRequest.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          type: true,
          status: true,
          totalToman: true,
          createdAt: true,
          updatedAt: true,
          steps: {
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              status: true,
              failureKind: true,
              error: true,
              priceToman: true,
              input: true,
              result: true,
              inquiryService: { select: { title: true, provider: true, code: true } },
            },
          },
        },
      }),
      this.prisma.inquiryResult.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          provider: true,
          code: true,
          input: true,
          result: true,
          success: true,
          failureKind: true,
          attempt: true,
          error: true,
          createdAt: true,
          inquiryService: { select: { title: true } },
        },
      }),
      this.prisma.assetInquiry.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          kind: true,
          status: true,
          phone: true,
          cardNumber: true,
          priceToman: true,
          input: true,
          result: true,
          error: true,
          createdAt: true,
          updatedAt: true,
          payment: {
            select: { id: true, status: true, amountToman: true, paidAt: true },
          },
        },
      }),
      this.prisma.wallet.findUnique({
        where: { userId },
        select: { balanceToman: true, updatedAt: true },
      }),
      this.prisma.walletTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          type: true,
          amountToman: true,
          balanceAfterToman: true,
          description: true,
          paymentId: true,
          referenceType: true,
          referenceId: true,
          createdAt: true,
        },
      }),
      this.prisma.userPhone.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, phone: true, label: true, verifiedAt: true, createdAt: true },
      }),
      this.prisma.userBankCard.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          cardNumber: true,
          bankName: true,
          holderName: true,
          sheba: true,
          verifiedAt: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      user: { ...profile, counts: _count },
      stats: {
        businesses: _count.businesses,
        publishedBusinesses,
        activeBoosts,
        subscriptions: _count.subscriptions,
        payments: _count.payments,
        paidPayments,
        totalPaidToman: paidAggregate._sum.amountToman ?? 0,
        invoices: _count.invoices,
        tickets: _count.tickets,
        openTickets,
        reviews: _count.reviews,
        notifications: _count.notifications,
        unreadNotifications,
        usageRecords: _count.usageRecords,
        sessions: _count.refreshSessions,
        verificationRequests: _count.verificationRequests,
        inquiryResults: _count.inquiryResults,
        assetInquiries: _count.assetInquiries,
        walletBalanceToman: wallet?.balanceToman ?? 0,
        phones: phones.length,
        bankCards: bankCards.length,
        lastLoginAt: sessions[0]?.createdAt ?? null,
      },
      businesses,
      subscriptions,
      payments,
      invoices,
      tickets,
      reviews,
      chat: conversation,
      usage: usage.map((row) => ({
        metric: row.metric,
        quantity: row._sum.quantity ?? 0,
      })),
      sessions,
      notifications,
      verificationRequests,
      inquiryResults,
      assetInquiries,
      wallet: {
        balanceToman: wallet?.balanceToman ?? 0,
        updatedAt: wallet?.updatedAt ?? null,
        transactions: walletTransactions,
      },
      phones,
      bankCards,
    };
  }

  async update(userId: string, dto: UpdateUserDto, actorId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true },
    });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'حساب کاربری پیدا نشد.' });
    }

    if (userId === actorId && (dto.isActive === false || dto.role === 'USER')) {
      throw new BadRequestException({
        code: 'CANNOT_MODIFY_SELF',
        message: 'نمی‌توانید دسترسی یا نقش حساب خودتان را محدود کنید.',
      });
    }

    if (dto.role === 'USER' && user.role === 'ADMIN') {
      const admins = await this.prisma.user.count({
        where: { role: 'ADMIN', isActive: true },
      });
      if (admins <= 1) {
        throw new BadRequestException({
          code: 'LAST_ADMIN',
          message: 'حداقل یک مدیر فعال باید باقی بماند.',
        });
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          ...(dto.isActive === undefined ? {} : { isActive: dto.isActive }),
          ...(dto.role === undefined ? {} : { role: dto.role }),
        },
        select: userSummarySelect,
      });
      if (dto.isActive === false) {
        await tx.refreshSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return updated;
    });

    if (dto.isActive !== undefined) {
      await this.notifications.notify({
        userId,
        type: 'ACCOUNT_UPDATED',
        title: dto.isActive ? 'حساب کاربری شما فعال شد' : 'حساب کاربری شما غیرفعال شد',
        body: dto.isActive
          ? 'دسترسی شما به پلتفرم برقرار شد.'
          : 'برای اطلاعات بیشتر با پشتیبانی تماس بگیرید.',
        link: '/dashboard',
      });
    }
    if (dto.role !== undefined) {
      await this.notifications.notify({
        userId,
        type: 'ACCOUNT_UPDATED',
        title: 'نقش حساب کاربری شما تغییر کرد',
        body: dto.role === 'ADMIN' ? 'اکنون دسترسی مدیریت دارید.' : 'دسترسی مدیریت شما برداشته شد.',
        link: '/dashboard',
      });
    }

    return updated;
  }
}
