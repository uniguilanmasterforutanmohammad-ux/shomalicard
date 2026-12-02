import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma, TicketStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AddTicketMessageDto } from './dto/add-ticket-message.dto';
import type { CreateTicketDto } from './dto/create-ticket.dto';
import type { TicketQueryDto } from './dto/ticket-query.dto';
import type { UpdateTicketDto } from './dto/update-ticket.dto';

const STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: 'باز',
  PENDING: 'در انتظار پاسخ',
  RESOLVED: 'حل‌شده',
  CLOSED: 'بسته',
};

const PREVIEW_LENGTH = 120;

function preview(body: string): string {
  return body.length > PREVIEW_LENGTH ? `${body.slice(0, PREVIEW_LENGTH)}…` : body;
}

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  async create(userId: string, dto: CreateTicketDto) {
    const ticket = await this.prisma.ticket.create({
      data: {
        userId,
        subject: dto.subject.trim(),
        category: dto.category ?? 'GENERAL',
        priority: dto.priority ?? 'NORMAL',
        lastMessageAt: new Date(),
        messages: {
          create: {
            authorId: userId,
            authorRole: 'USER',
            body: dto.message.trim(),
          },
        },
      },
      select: { id: true, subject: true, status: true, priority: true, createdAt: true },
    });

    await this.notifications.notify({
      userId,
      type: 'TICKET_CREATED',
      title: 'تیکت پشتیبانی شما ثبت شد',
      body: ticket.subject,
      link: `/support?ticket=${ticket.id}`,
    });
    await this.notifications.notifyAdmins({
      type: 'TICKET_CREATED',
      title: 'تیکت پشتیبانی جدید',
      body: `${ticket.subject} — ${preview(dto.message)}`,
      link: `/admin/tickets?ticket=${ticket.id}`,
    });

    return ticket;
  }

  async listMine(userId: string) {
    const [items, grouped] = await this.prisma.$transaction([
      this.prisma.ticket.findMany({
        where: { userId },
        orderBy: { lastMessageAt: 'desc' },
        take: 50,
        include: {
          messages: {
            where: { isInternal: false },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { body: true, authorRole: true, createdAt: true },
          },
          _count: { select: { messages: { where: { isInternal: false } } } },
        },
      }),
      this.prisma.ticket.groupBy({
        by: ['status'],
        where: { userId },
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
    ]);

    return {
      items: items.map((ticket) => ({
        id: ticket.id,
        subject: ticket.subject,
        category: ticket.category,
        priority: ticket.priority,
        status: ticket.status,
        lastMessageAt: ticket.lastMessageAt,
        createdAt: ticket.createdAt,
        messageCount: ticket._count.messages,
        lastMessage: ticket.messages[0] ?? null,
      })),
      counts: this.toCounts(grouped),
    };
  }

  async getMine(userId: string, id: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, userId },
      include: {
        messages: {
          where: { isInternal: false },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            body: true,
            authorRole: true,
            createdAt: true,
            author: { select: { displayName: true } },
          },
        },
      },
    });
    if (!ticket) throw this.notFound();

    return {
      id: ticket.id,
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      closedAt: ticket.closedAt,
      messages: ticket.messages,
    };
  }

  async replyMine(userId: string, id: string, dto: AddTicketMessageDto) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, userId },
      select: { id: true, subject: true, status: true },
    });
    if (!ticket) throw this.notFound();

    const body = dto.body.trim();
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ticketMessage.create({
        data: { ticketId: id, authorId: userId, authorRole: 'USER', body },
        select: { id: true, body: true, authorRole: true, createdAt: true },
      });
      await tx.ticket.update({
        where: { id },
        data: {
          lastMessageAt: created.createdAt,
          status: 'OPEN',
          closedAt: null,
        },
      });
      return created;
    });

    await this.notifications.notifyAdmins({
      type: 'TICKET_REPLY',
      title: 'پاسخ جدید کاربر در تیکت',
      body: `${ticket.subject} — ${preview(body)}`,
      link: `/admin/tickets?ticket=${id}`,
    });

    return message;
  }

  async closeMine(userId: string, id: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, userId },
      select: { id: true, status: true },
    });
    if (!ticket) throw this.notFound();
    if (ticket.status === 'CLOSED') return { id, status: 'CLOSED' as const };

    await this.prisma.ticket.update({
      where: { id },
      data: { status: 'CLOSED', closedAt: new Date() },
    });
    return { id, status: 'CLOSED' as const };
  }

  async listForAdmin(query: TicketQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.TicketWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.q
        ? {
            OR: [
              { subject: { contains: query.q, mode: 'insensitive' } },
              { user: { phone: { contains: query.q } } },
              { user: { email: { contains: query.q, mode: 'insensitive' } } },
              { user: { displayName: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total, grouped] = await this.prisma.$transaction([
      this.prisma.ticket.findMany({
        where,
        orderBy: [{ lastMessageAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: { select: { id: true, displayName: true, phone: true, email: true } },
          assignedTo: { select: { id: true, displayName: true } },
          messages: {
            where: { isInternal: false },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { body: true, authorRole: true, createdAt: true },
          },
          _count: { select: { messages: { where: { isInternal: false } } } },
        },
      }),
      this.prisma.ticket.count({ where }),
      this.prisma.ticket.groupBy({
        by: ['status'],
        orderBy: { status: 'asc' },
        _count: { _all: true },
      }),
    ]);

    return {
      items: items.map((ticket) => ({
        id: ticket.id,
        subject: ticket.subject,
        category: ticket.category,
        priority: ticket.priority,
        status: ticket.status,
        lastMessageAt: ticket.lastMessageAt,
        createdAt: ticket.createdAt,
        messageCount: ticket._count.messages,
        lastMessage: ticket.messages[0] ?? null,
        user: ticket.user,
        assignedTo: ticket.assignedTo,
      })),
      counts: this.toCounts(grouped),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getForAdmin(id: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, displayName: true, phone: true, email: true, createdAt: true },
        },
        assignedTo: { select: { id: true, displayName: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            body: true,
            authorRole: true,
            isInternal: true,
            createdAt: true,
            author: { select: { id: true, displayName: true } },
          },
        },
      },
    });
    if (!ticket) throw this.notFound();
    return ticket;
  }

  async replyAsAdmin(adminId: string, id: string, dto: AddTicketMessageDto) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        subject: true,
        status: true,
        user: { select: { email: true, displayName: true } },
      },
    });
    if (!ticket) throw this.notFound();

    const internal = dto.internal ?? false;
    const body = dto.body.trim();
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ticketMessage.create({
        data: { ticketId: id, authorId: adminId, authorRole: 'ADMIN', body, isInternal: internal },
        select: { id: true, body: true, authorRole: true, isInternal: true, createdAt: true },
      });
      if (!internal) {
        await tx.ticket.update({
          where: { id },
          data: { lastMessageAt: created.createdAt, status: 'PENDING', closedAt: null },
        });
      }
      return created;
    });

    if (!internal) {
      await this.notifications.notify({
        userId: ticket.userId,
        type: 'TICKET_REPLY',
        title: 'پاسخ جدید از پشتیبانی',
        body: `${ticket.subject} — ${preview(body)}`,
        link: `/support?ticket=${id}`,
      });

      if (ticket.user.email) {
        const origin = this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
        const link = `${origin}/support?ticket=${id}`;
        await this.notifications.sendEmail(
          ticket.user.email,
          `پاسخ جدید به تیکت شما: ${ticket.subject}`,
          `${body}\n\nبرای مشاهده و ادامه گفتگو: ${link}`,
        );
      }
    }

    return message;
  }

  async updateTicket(id: string, dto: UpdateTicketDto) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      select: { id: true, userId: true, subject: true, status: true },
    });
    if (!ticket) throw this.notFound();

    const data: Prisma.TicketUpdateInput = {};
    if (dto.status) {
      data.status = dto.status;
      data.closedAt = dto.status === 'CLOSED' ? new Date() : null;
    }
    if (dto.priority) data.priority = dto.priority;
    if (dto.assignedToId !== undefined) {
      if (dto.assignedToId === null) {
        data.assignedTo = { disconnect: true };
      } else {
        const assignee = await this.prisma.user.findUnique({
          where: { id: dto.assignedToId },
          select: { role: true, isActive: true },
        });
        if (!assignee || assignee.role !== 'ADMIN' || !assignee.isActive) {
          throw new BadRequestException({
            code: 'INVALID_ASSIGNEE',
            message: 'مسئول تیکت باید یک مدیر فعال باشد.',
          });
        }
        data.assignedTo = { connect: { id: dto.assignedToId } };
      }
    }

    const updated = await this.prisma.ticket.update({
      where: { id },
      data,
      select: {
        id: true,
        status: true,
        priority: true,
        assignedToId: true,
        updatedAt: true,
        closedAt: true,
      },
    });

    if (dto.status && dto.status !== ticket.status) {
      await this.notifications.notify({
        userId: ticket.userId,
        type: 'TICKET_STATUS_CHANGED',
        title: `وضعیت تیکت شما: ${STATUS_LABELS[dto.status]}`,
        body: ticket.subject,
        link: `/support?ticket=${id}`,
      });
    }

    return updated;
  }

  async listAssignees() {
    return this.prisma.user.findMany({
      where: { role: 'ADMIN', isActive: true },
      select: { id: true, displayName: true, email: true },
      orderBy: { displayName: 'asc' },
    });
  }

  private toCounts(grouped: { status: TicketStatus; _count: unknown }[]) {
    const counts: Record<TicketStatus, number> = { OPEN: 0, PENDING: 0, RESOLVED: 0, CLOSED: 0 };
    for (const row of grouped) {
      const count = row._count as { _all?: number } | true | undefined;
      counts[row.status] = typeof count === 'object' && count ? (count._all ?? 0) : 0;
    }
    return counts;
  }

  private notFound() {
    return new NotFoundException({
      code: 'TICKET_NOT_FOUND',
      message: 'تیکت پیدا نشد.',
    });
  }
}
