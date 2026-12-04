import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NotificationType, OtpChannel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BaleProvider } from './providers/bale.provider';
import { EmailProvider } from './providers/email.provider';
import { SmsProvider } from './providers/sms.provider';
import { notificationEmailTemplate } from './templates/notification.template';

const EMAIL_NOTIFICATION_TYPES = new Set<NotificationType>([
  'PAYMENT_SUCCEEDED',
  'PAYMENT_FAILED',
  'BUSINESS_APPROVED',
  'BUSINESS_REJECTED',
  'BUSINESS_SUSPENDED',
  'TICKET_REPLY',
  'SYSTEM',
]);

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  link?: string | null;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly sms: SmsProvider,
    private readonly bale: BaleProvider,
    private readonly email: EmailProvider,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  get baleConfigured(): boolean {
    return this.bale.configured;
  }

  /** Delivers a caller-supplied code through the Bale messenger. */
  async sendOtpViaBale(phone: string, code: string): Promise<void> {
    await this.bale.sendOtp(phone, code);
  }

  /**
   * Delivers a one-time code and returns the code that was actually sent.
   * SMS may let the provider generate the code, so callers must hash the
   * returned value rather than the code they generated locally.
   */
  async sendOtp(channel: OtpChannel, identifier: string, code: string): Promise<string> {
    if (channel === 'SMS') {
      return this.sms.sendOtp(identifier, code);
    }

    const ttlSeconds = this.config.getOrThrow<number>('OTP_TTL_SECONDS');
    await this.email.sendOtp(identifier, code, Math.max(1, Math.round(ttlSeconds / 60)));
    return code;
  }

  async notify(input: CreateNotificationInput): Promise<void> {
    await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
      },
    });

    if (EMAIL_NOTIFICATION_TYPES.has(input.type)) {
      const user = await this.prisma.user.findUnique({
        where: { id: input.userId },
        select: { email: true, displayName: true },
      });
      if (user?.email) {
        const template = notificationEmailTemplate({
          title: input.title,
          body: input.body,
          link: input.link,
          name: user.displayName,
          webOrigin: this.config.get<string>('WEB_ORIGIN', 'http://localhost:3000'),
        });
        await this.sendEmail(user.email, template.subject, template.text, template.html);
      }
    }
  }

  async notifyAdmins(input: Omit<CreateNotificationInput, 'userId'>): Promise<void> {
    const admins = await this.prisma.user.findMany({
      where: { role: 'ADMIN', isActive: true },
      select: { id: true },
    });
    if (admins.length === 0) return;

    await this.prisma.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
      })),
    });
  }

  async list(userId: string, unreadOnly = false) {
    const where = { userId, ...(unreadOnly ? { readAt: null } : {}) };
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);

    return {
      items: items.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        link: item.link,
        read: item.readAt !== null,
        createdAt: item.createdAt,
      })),
      unreadCount,
    };
  }

  async markRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
      select: { id: true, readAt: true },
    });
    if (!notification) {
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'اعلان پیدا نشد.',
      });
    }
    if (notification.readAt) return { id, read: true };

    await this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
    return { id, read: true };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.prisma.notification.deleteMany({ where: { id, userId } });
    if (result.count === 0) {
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'اعلان پیدا نشد.',
      });
    }
  }

  async sendEmail(to: string, subject: string, text: string, html?: string): Promise<void> {
    try {
      await this.email.sendEmail(to, subject, text, html);
    } catch (error) {
      this.logger.warn(`Notification email to ${to} failed: ${(error as Error).message}`);
    }
  }
}
