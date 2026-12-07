import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChatEventsService } from './chat-events.service';

const MESSAGE_LIMIT = 200;
const PREVIEW_LENGTH = 100;

const messageSelect = {
  id: true,
  conversationId: true,
  body: true,
  senderRole: true,
  createdAt: true,
  sender: { select: { id: true, displayName: true } },
} as const;

function preview(body: string): string {
  return body.length > PREVIEW_LENGTH ? `${body.slice(0, PREVIEW_LENGTH)}…` : body;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: ChatEventsService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  async getOrCreate(userId: string) {
    const { id } = await this.ensureOpenConversation(userId);
    const conversation = await this.prisma.chatConversation.findUniqueOrThrow({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: MESSAGE_LIMIT, select: messageSelect },
      },
    });
    return this.present(conversation);
  }

  async listMine(userId: string) {
    const rows = await this.prisma.chatConversation.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        status: true,
        createdAt: true,
        closedAt: true,
        lastMessageAt: true,
        lastMessagePreview: true,
        _count: { select: { messages: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: messageSelect },
      },
    });

    return {
      items: rows.map((row) => ({
        id: row.id,
        status: row.status,
        createdAt: row.createdAt,
        closedAt: row.closedAt,
        lastMessageAt: row.lastMessageAt,
        lastMessagePreview: row.lastMessagePreview,
        messageCount: row._count.messages,
        lastMessage: row.messages[0] ?? null,
      })),
    };
  }

  async getMine(userId: string, id: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id, userId },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: MESSAGE_LIMIT, select: messageSelect },
      },
    });
    if (!conversation) throw this.notFound();
    return this.present(conversation);
  }

  async sendFromUser(userId: string, body: string) {
    const conversation = await this.ensureOpenConversation(userId);
    const text = body.trim();
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.chatMessage.create({
        data: { conversationId: conversation.id, senderId: userId, senderRole: 'USER', body: text },
        select: messageSelect,
      });
      await tx.chatConversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: created.createdAt,
          lastMessagePreview: preview(text),
        },
      });
      return created;
    });

    this.events.publish({
      type: 'message',
      audience: 'conversation',
      userId,
      conversationId: conversation.id,
      payload: message,
    });

    if (!this.events.isSupportOnline()) {
      await this.notifications.notifyAdmins({
        type: 'CHAT_MESSAGE',
        title: 'پیام جدید در گفتگوی زنده',
        body: preview(text),
        link: '/admin/chat',
      });
    }

    return message;
  }

  async getStatus(userId: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { userId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, userLastReadAt: true },
    });
    if (!conversation) {
      return { online: this.events.isSupportOnline(), unreadCount: 0 };
    }

    const unreadCount = await this.prisma.chatMessage.count({
      where: {
        conversationId: conversation.id,
        senderRole: 'ADMIN',
        ...(conversation.userLastReadAt ? { createdAt: { gt: conversation.userLastReadAt } } : {}),
      },
    });
    return { online: this.events.isSupportOnline(), unreadCount };
  }

  async markUserRead(userId: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { userId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (!conversation) return { readAt: null };

    const readAt = new Date();
    await this.prisma.chatConversation.update({
      where: { id: conversation.id },
      data: { userLastReadAt: readAt },
    });
    this.events.publish({
      type: 'read',
      audience: 'conversation',
      userId,
      conversationId: conversation.id,
      payload: { role: 'USER', readAt },
    });
    return { readAt };
  }

  async setUserTyping(userId: string): Promise<void> {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { userId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (!conversation) return;

    this.events.publish({
      type: 'typing',
      audience: 'conversation',
      userId,
      conversationId: conversation.id,
      payload: { role: 'USER' },
    });
  }

  async listForAdmin(q?: string) {
    const where: Prisma.ChatConversationWhereInput = q
      ? {
          user: {
            OR: [
              { displayName: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          },
        }
      : {};

    const conversations = await this.prisma.chatConversation.findMany({
      where,
      orderBy: { lastMessageAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, displayName: true, phone: true, email: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: messageSelect },
      },
    });

    const unreadRows = await this.prisma.$queryRaw<{ id: string; unread: number }[]>`
      SELECT c.id, COUNT(m.id)::int AS unread
      FROM "ChatConversation" c
      LEFT JOIN "ChatMessage" m
        ON m."conversationId" = c.id
        AND m."senderRole" = 'USER'
        AND (c."adminLastReadAt" IS NULL OR m."createdAt" > c."adminLastReadAt")
      GROUP BY c.id
    `;
    const unreadMap = new Map(unreadRows.map((row) => [row.id, Number(row.unread)]));

    const items = conversations.map((conversation) => ({
      id: conversation.id,
      user: conversation.user,
      lastMessage: conversation.messages[0] ?? null,
      lastMessagePreview: conversation.lastMessagePreview,
      lastMessageAt: conversation.lastMessageAt,
      createdAt: conversation.createdAt,
      unreadCount: unreadMap.get(conversation.id) ?? 0,
      online: this.events.isUserOnline(conversation.userId),
      status: conversation.status,
      closedAt: conversation.closedAt,
    }));

    return {
      items,
      totalUnread: items.reduce((sum, item) => sum + item.unreadCount, 0),
      waiting: items.filter((item) => item.unreadCount > 0).length,
      online: this.events.isSupportOnline(),
    };
  }

  async getForAdmin(id: string) {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, displayName: true, phone: true, email: true, createdAt: true },
        },
        messages: { orderBy: { createdAt: 'desc' }, take: MESSAGE_LIMIT, select: messageSelect },
      },
    });
    if (!conversation) throw this.notFound();

    return {
      id: conversation.id,
      user: conversation.user,
      createdAt: conversation.createdAt,
      lastMessageAt: conversation.lastMessageAt,
      userLastReadAt: conversation.userLastReadAt,
      adminLastReadAt: conversation.adminLastReadAt,
      online: this.events.isUserOnline(conversation.userId),
      status: conversation.status,
      closedAt: conversation.closedAt,
      messages: [...conversation.messages].reverse(),
    };
  }

  async sendFromAdmin(adminId: string, id: string, body: string) {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        user: { select: { email: true, displayName: true } },
      },
    });
    if (!conversation) throw this.notFound();

    const text = body.trim();
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.chatMessage.create({
        data: { conversationId: id, senderId: adminId, senderRole: 'ADMIN', body: text },
        select: messageSelect,
      });
      await tx.chatConversation.update({
        where: { id },
        data: { lastMessageAt: created.createdAt, lastMessagePreview: preview(text) },
      });
      return created;
    });

    this.events.publish({
      type: 'message',
      audience: 'conversation',
      userId: conversation.userId,
      conversationId: id,
      payload: message,
    });

    if (!this.events.isUserOnline(conversation.userId)) {
      await this.notifications.notify({
        userId: conversation.userId,
        type: 'CHAT_MESSAGE',
        title: 'پیام جدید از پشتیبانی',
        body: preview(text),
        link: '/chat',
      });

      if (conversation.user.email) {
        const origin = this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
        await this.notifications.sendEmail(
          conversation.user.email,
          'پیام جدید از پشتیبانی شمالی‌کارد',
          `${text}\n\nبرای ادامه گفتگو: ${origin}/chat`,
        );
      }
    }

    return message;
  }

  async markAdminRead(id: string) {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!conversation) throw this.notFound();

    const readAt = new Date();
    await this.prisma.chatConversation.update({
      where: { id },
      data: { adminLastReadAt: readAt },
    });
    this.events.publish({
      type: 'read',
      audience: 'conversation',
      userId: conversation.userId,
      conversationId: id,
      payload: { role: 'ADMIN', readAt },
    });
    return { readAt };
  }

  async closeByAdmin(adminId: string, id: string) {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id },
      select: { id: true, userId: true, status: true, closedAt: true },
    });
    if (!conversation) throw this.notFound();

    if (conversation.status === 'CLOSED') {
      return { status: 'CLOSED' as const, closedAt: conversation.closedAt };
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.chatConversation.update({
        where: { id },
        data: { status: 'CLOSED', closedAt: new Date(), closedById: adminId },
        select: { closedAt: true },
      });
      const message = await tx.chatMessage.create({
        data: {
          conversationId: id,
          senderRole: 'SYSTEM',
          body: 'گفتگو توسط پشتیبانی بسته شد.',
        },
        select: messageSelect,
      });
      await tx.chatConversation.update({
        where: { id },
        data: { lastMessageAt: message.createdAt, lastMessagePreview: preview(message.body) },
      });
      return { closedAt: updated.closedAt, message };
    });

    this.events.publish({
      type: 'message',
      audience: 'conversation',
      userId: conversation.userId,
      conversationId: id,
      payload: result.message,
    });
    this.events.publish({
      type: 'status',
      audience: 'conversation',
      userId: conversation.userId,
      conversationId: id,
      payload: { status: 'CLOSED', closedAt: result.closedAt },
    });

    return { status: 'CLOSED' as const, closedAt: result.closedAt };
  }

  async setAdminTyping(id: string): Promise<void> {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!conversation) throw this.notFound();

    this.events.publish({
      type: 'typing',
      audience: 'conversation',
      userId: conversation.userId,
      conversationId: id,
      payload: { role: 'ADMIN' },
    });
  }

  private async ensureOpenConversation(userId: string) {
    const existing = await this.prisma.chatConversation.findFirst({
      where: { userId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (existing) return existing;

    try {
      return await this.prisma.chatConversation.create({
        data: { userId },
        select: { id: true },
      });
    } catch (error) {
      // The partial unique index allows only one OPEN conversation per user.
      // A concurrent request may have created it first; reuse that one.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const created = await this.prisma.chatConversation.findFirst({
          where: { userId, status: 'OPEN' },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });
        if (created) return created;
      }
      throw error;
    }
  }

  private present(conversation: {
    id: string;
    createdAt: Date;
    lastMessageAt: Date;
    lastMessagePreview: string | null;
    userLastReadAt: Date | null;
    adminLastReadAt: Date | null;
    status: 'OPEN' | 'CLOSED';
    closedAt: Date | null;
    messages: { createdAt: Date }[];
  }) {
    return {
      id: conversation.id,
      createdAt: conversation.createdAt,
      lastMessageAt: conversation.lastMessageAt,
      lastMessagePreview: conversation.lastMessagePreview,
      userLastReadAt: conversation.userLastReadAt,
      adminLastReadAt: conversation.adminLastReadAt,
      status: conversation.status,
      closedAt: conversation.closedAt,
      messages: [...conversation.messages].reverse(),
    };
  }

  private notFound() {
    return new NotFoundException({
      code: 'CHAT_CONVERSATION_NOT_FOUND',
      message: 'گفت‌وگو پیدا نشد.',
    });
  }
}
