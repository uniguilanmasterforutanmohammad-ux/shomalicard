import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SupportService } from './support.service';

function createService() {
  const tx = {
    ticketMessage: { create: vi.fn() },
    ticket: { update: vi.fn() },
  };
  const prisma = {
    ticket: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
    },
    ticketMessage: { create: vi.fn() },
    user: { findMany: vi.fn(), findUnique: vi.fn() },
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === 'function') return (arg as (client: typeof tx) => unknown)(tx);
      return Promise.all(arg as Promise<unknown>[]);
    }),
  };
  const notifications = {
    notify: vi.fn(),
    notifyAdmins: vi.fn(),
    sendEmail: vi.fn(),
  };
  const config = { get: vi.fn().mockReturnValue('http://localhost:3000') };

  return {
    service: new SupportService(prisma as never, notifications as never, config as never),
    prisma,
    tx,
    notifications,
  };
}

describe('SupportService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a ticket with its first message and notifies the user and admins', async () => {
    const { service, prisma, notifications } = createService();
    prisma.ticket.create.mockResolvedValue({
      id: 'ticket-1',
      subject: 'Help',
      status: 'OPEN',
      priority: 'NORMAL',
      createdAt: new Date(),
    });

    const result = await service.create('user-1', {
      subject: '  Help  ',
      message: '  I need help  ',
    });

    expect(result.id).toBe('ticket-1');
    expect(prisma.ticket.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          subject: 'Help',
          messages: {
            create: { authorId: 'user-1', authorRole: 'USER', body: 'I need help' },
          },
        }),
      }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', type: 'TICKET_CREATED' }),
    );
    expect(notifications.notifyAdmins).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'TICKET_CREATED' }),
    );
  });

  it('reopens a closed ticket when the user replies', async () => {
    const { service, prisma, tx, notifications } = createService();
    prisma.ticket.findFirst.mockResolvedValue({
      id: 'ticket-1',
      subject: 'Help',
      status: 'CLOSED',
    });
    tx.ticketMessage.create.mockResolvedValue({
      id: 'message-1',
      body: 'Again',
      authorRole: 'USER',
      createdAt: new Date(),
    });

    await service.replyMine('user-1', 'ticket-1', { body: 'Again' });

    expect(tx.ticket.update).toHaveBeenCalledWith({
      where: { id: 'ticket-1' },
      data: expect.objectContaining({ status: 'OPEN', closedAt: null }),
    });
    expect(notifications.notifyAdmins).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'TICKET_REPLY' }),
    );
  });

  it('rejects access to tickets owned by another user', async () => {
    const { service, prisma } = createService();
    prisma.ticket.findFirst.mockResolvedValue(null);

    await expect(service.getMine('user-1', 'ticket-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('notifies and emails the user when an admin replies publicly', async () => {
    const { service, prisma, tx, notifications } = createService();
    prisma.ticket.findUnique.mockResolvedValue({
      id: 'ticket-1',
      userId: 'user-1',
      subject: 'Help',
      status: 'OPEN',
      user: { email: 'user@example.com', displayName: 'User' },
    });
    tx.ticketMessage.create.mockResolvedValue({
      id: 'message-1',
      body: 'Done',
      authorRole: 'ADMIN',
      isInternal: false,
      createdAt: new Date(),
    });

    await service.replyAsAdmin('admin-1', 'ticket-1', { body: 'Done' });

    expect(tx.ticket.update).toHaveBeenCalledWith({
      where: { id: 'ticket-1' },
      data: expect.objectContaining({ status: 'PENDING' }),
    });
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', type: 'TICKET_REPLY' }),
    );
    expect(notifications.sendEmail).toHaveBeenCalledWith(
      'user@example.com',
      expect.stringContaining('Help'),
      expect.stringContaining('http://localhost:3000/support?ticket=ticket-1'),
    );
  });

  it('does not notify the user for internal notes', async () => {
    const { service, prisma, tx, notifications } = createService();
    prisma.ticket.findUnique.mockResolvedValue({
      id: 'ticket-1',
      userId: 'user-1',
      subject: 'Help',
      status: 'OPEN',
      user: { email: 'user@example.com', displayName: 'User' },
    });
    tx.ticketMessage.create.mockResolvedValue({
      id: 'message-1',
      body: 'Note',
      authorRole: 'ADMIN',
      isInternal: true,
      createdAt: new Date(),
    });

    await service.replyAsAdmin('admin-1', 'ticket-1', { body: 'Note', internal: true });

    expect(tx.ticket.update).not.toHaveBeenCalled();
    expect(notifications.notify).not.toHaveBeenCalled();
    expect(notifications.sendEmail).not.toHaveBeenCalled();
  });

  it('notifies the owner when the ticket status changes', async () => {
    const { service, prisma, notifications } = createService();
    prisma.ticket.findUnique.mockResolvedValue({
      id: 'ticket-1',
      userId: 'user-1',
      subject: 'Help',
      status: 'OPEN',
    });
    prisma.ticket.update.mockResolvedValue({
      id: 'ticket-1',
      status: 'RESOLVED',
      priority: 'NORMAL',
      assignedToId: null,
      updatedAt: new Date(),
      closedAt: null,
    });

    await service.updateTicket('ticket-1', { status: 'RESOLVED' });

    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', type: 'TICKET_STATUS_CHANGED' }),
    );
  });
});
