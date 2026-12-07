import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatService } from './chat.service';

function createService() {
  const tx = {
    chatMessage: { create: vi.fn() },
    chatConversation: { update: vi.fn() },
  };
  const prisma = {
    chatConversation: {
      upsert: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    chatMessage: { create: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    $queryRaw: vi.fn(),
  };
  const events = {
    publish: vi.fn(),
    isSupportOnline: vi.fn().mockReturnValue(false),
    isUserOnline: vi.fn().mockReturnValue(false),
  };
  const notifications = {
    notify: vi.fn(),
    notifyAdmins: vi.fn(),
    sendEmail: vi.fn(),
  };
  const config = { get: vi.fn().mockReturnValue('http://localhost:3000') };

  return {
    service: new ChatService(
      prisma as never,
      events as never,
      notifications as never,
      config as never,
    ),
    prisma,
    tx,
    events,
    notifications,
  };
}

describe('ChatService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stores a user message, publishes it and notifies admins when support is offline', async () => {
    const { service, prisma, tx, events, notifications } = createService();
    prisma.chatConversation.findFirst.mockResolvedValue({ id: 'conv-1' });
    const message = {
      id: 'msg-1',
      body: 'Hello',
      senderRole: 'USER',
      createdAt: new Date(),
      sender: { id: 'user-1', displayName: null },
    };
    tx.chatMessage.create.mockResolvedValue(message);

    const result = await service.sendFromUser('user-1', '  Hello  ');

    expect(result).toBe(message);
    expect(tx.chatMessage.create).toHaveBeenCalledWith({
      data: { conversationId: 'conv-1', senderId: 'user-1', senderRole: 'USER', body: 'Hello' },
      select: expect.any(Object),
    });
    expect(tx.chatConversation.update).toHaveBeenCalledWith({
      where: { id: 'conv-1' },
      data: {
        lastMessageAt: message.createdAt,
        lastMessagePreview: 'Hello',
      },
    });
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'message', conversationId: 'conv-1', userId: 'user-1' }),
    );
    expect(notifications.notifyAdmins).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'CHAT_MESSAGE', link: '/admin/chat' }),
    );
  });

  it('skips admin notifications while support is online', async () => {
    const { service, prisma, tx, events, notifications } = createService();
    prisma.chatConversation.findFirst.mockResolvedValue({ id: 'conv-1' });
    tx.chatMessage.create.mockResolvedValue({
      id: 'msg-1',
      body: 'Hi',
      senderRole: 'USER',
      createdAt: new Date(),
      sender: null,
    });
    events.isSupportOnline.mockReturnValue(true);

    await service.sendFromUser('user-1', 'Hi');

    expect(notifications.notifyAdmins).not.toHaveBeenCalled();
  });

  it('notifies and emails the user when an admin replies to an offline user', async () => {
    const { service, prisma, tx, notifications } = createService();
    prisma.chatConversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      userId: 'user-1',
      user: { email: 'user@example.com', displayName: 'User' },
    });
    const message = {
      id: 'msg-2',
      body: 'Reply',
      senderRole: 'ADMIN',
      createdAt: new Date(),
      sender: { id: 'admin-1', displayName: 'Admin' },
    };
    tx.chatMessage.create.mockResolvedValue(message);

    await service.sendFromAdmin('admin-1', 'conv-1', 'Reply');

    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', type: 'CHAT_MESSAGE', link: '/chat' }),
    );
    expect(notifications.sendEmail).toHaveBeenCalledWith(
      'user@example.com',
      expect.any(String),
      expect.stringContaining('http://localhost:3000/chat'),
    );
  });

  it('computes unread admin messages for the user', async () => {
    const { service, prisma, events } = createService();
    prisma.chatConversation.findFirst.mockResolvedValue({
      id: 'conv-1',
      userLastReadAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    prisma.chatMessage.count.mockResolvedValue(3);
    events.isSupportOnline.mockReturnValue(true);

    const status = await service.getStatus('user-1');

    expect(status).toEqual({ online: true, unreadCount: 3 });
    expect(prisma.chatMessage.count).toHaveBeenCalledWith({
      where: {
        conversationId: 'conv-1',
        senderRole: 'ADMIN',
        createdAt: { gt: new Date('2026-01-01T00:00:00.000Z') },
      },
    });
  });

  it('marks the user conversation as read and broadcasts a read event', async () => {
    const { service, prisma, events } = createService();
    prisma.chatConversation.findFirst.mockResolvedValue({ id: 'conv-1' });

    const result = await service.markUserRead('user-1');

    expect(result.readAt).toBeInstanceOf(Date);
    expect(prisma.chatConversation.update).toHaveBeenCalledWith({
      where: { id: 'conv-1' },
      data: { userLastReadAt: result.readAt },
    });
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'read', payload: { role: 'USER', readAt: result.readAt } }),
    );
  });

  it('throws when an admin opens a missing conversation', async () => {
    const { service, prisma } = createService();
    prisma.chatConversation.findUnique.mockResolvedValue(null);

    await expect(service.getForAdmin('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lets an admin close a conversation and broadcasts the status', async () => {
    const { service, prisma, tx, events } = createService();
    prisma.chatConversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      userId: 'user-1',
      status: 'OPEN',
    });
    const closedAt = new Date();
    tx.chatConversation.update.mockResolvedValue({ closedAt });
    tx.chatMessage.create.mockResolvedValue({
      id: 'sys-1',
      body: 'گفتگو توسط پشتیبانی بسته شد.',
      senderRole: 'SYSTEM',
      createdAt: closedAt,
      sender: null,
    });

    const result = await service.closeByAdmin('admin-1', 'conv-1');

    expect(result).toEqual({ status: 'CLOSED', closedAt });
    expect(tx.chatConversation.update).toHaveBeenCalledWith({
      where: { id: 'conv-1' },
      data: { status: 'CLOSED', closedAt: expect.any(Date), closedById: 'admin-1' },
      select: { closedAt: true },
    });
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'status', conversationId: 'conv-1' }),
    );
  });

  it('starts a fresh conversation when the previous one was closed', async () => {
    const { service, prisma, tx } = createService();
    prisma.chatConversation.findFirst.mockResolvedValue(null);
    prisma.chatConversation.create.mockResolvedValue({ id: 'conv-2' });
    tx.chatMessage.create.mockResolvedValue({
      id: 'msg-2',
      conversationId: 'conv-2',
      body: 'New request',
      senderRole: 'USER',
      createdAt: new Date(),
      sender: null,
    });

    await service.sendFromUser('user-1', 'New request');

    expect(prisma.chatConversation.create).toHaveBeenCalledWith({
      data: { userId: 'user-1' },
      select: { id: true },
    });
    expect(tx.chatMessage.create).toHaveBeenCalledWith({
      data: {
        conversationId: 'conv-2',
        senderId: 'user-1',
        senderRole: 'USER',
        body: 'New request',
      },
      select: expect.any(Object),
    });
  });

  it('lists the users conversation history newest first', async () => {
    const { service, prisma } = createService();
    prisma.chatConversation.findMany.mockResolvedValue([
      {
        id: 'conv-2',
        status: 'OPEN',
        createdAt: new Date('2026-02-01T00:00:00Z'),
        closedAt: null,
        lastMessageAt: new Date('2026-02-01T00:00:00Z'),
        lastMessagePreview: 'New',
        _count: { messages: 1 },
        messages: [{ id: 'msg-2', body: 'New', senderRole: 'USER', createdAt: new Date() }],
      },
      {
        id: 'conv-1',
        status: 'CLOSED',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        closedAt: new Date('2026-01-02T00:00:00Z'),
        lastMessageAt: new Date('2026-01-02T00:00:00Z'),
        lastMessagePreview: 'Old',
        _count: { messages: 4 },
        messages: [{ id: 'msg-1', body: 'Old', senderRole: 'USER', createdAt: new Date() }],
      },
    ]);

    const result = await service.listMine('user-1');

    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({ id: 'conv-2', status: 'OPEN', messageCount: 1 });
    expect(result.items[1]).toMatchObject({ id: 'conv-1', status: 'CLOSED', messageCount: 4 });
  });
});
