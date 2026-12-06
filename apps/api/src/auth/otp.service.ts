import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { OtpChannel, User } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { hmacSha256, randomDigits, safeEqualHex } from '../common/utils/crypto.util';
import { parseIdentifier } from '../common/utils/identifier';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import type { OtpChallenge, OtpDelivery, OtpVia, RequestMeta } from './types/auth.types';

const OTP_LENGTH = 6;

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly pepperValue: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {
    const configuredPepper = this.config.get<string>('OTP_PEPPER');
    if (configuredPepper) {
      this.pepperValue = configuredPepper;
    } else {
      this.pepperValue = this.config.getOrThrow<string>('JWT_SECRET');
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.warn(
          'OTP_PEPPER is not set; falling back to JWT_SECRET. Set a dedicated OTP_PEPPER in production.',
        );
      }
    }
  }

  async request(
    identifier: string,
    meta: RequestMeta,
    via: OtpVia = 'auto',
  ): Promise<OtpChallenge> {
    const { channel, value } = parseIdentifier(identifier);

    const cooldownSeconds = this.config.getOrThrow<number>('OTP_RESEND_COOLDOWN_SECONDS');
    const maxPerHour = this.config.getOrThrow<number>('OTP_MAX_PER_HOUR');
    const maxPerIpPerHour = this.config.getOrThrow<number>('OTP_MAX_PER_IP_PER_HOUR');
    const ttlSeconds = this.config.getOrThrow<number>('OTP_TTL_SECONDS');
    const maxAttempts = this.config.getOrThrow<number>('OTP_MAX_ATTEMPTS');

    if (meta.ip) {
      const ipCount = await this.redis.increment(`otp:ip:${meta.ip}`, 3600);
      if (ipCount > maxPerIpPerHour) {
        throw new HttpException(
          {
            code: 'OTP_IP_RATE_LIMITED',
            message: 'درخواست‌های تأیید از این شبکه بیش از حد مجاز است. بعداً دوباره تلاش کنید.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // Include the requested delivery so a user who did not receive the Bale
    // message can immediately ask for an SMS without waiting out the cooldown.
    const cooldownKey = `otp:cooldown:${channel}:${value}:${via}`;
    const acquired = await this.redis.setIfAbsent(cooldownKey, cooldownSeconds);
    if (!acquired) {
      const retryAfter = Math.max(await this.redis.ttl(cooldownKey), 1);
      throw new HttpException(
        {
          code: 'OTP_COOLDOWN',
          message: `لطفاً ${retryAfter.toLocaleString('fa-IR')} ثانیه دیگر برای درخواست کد جدید صبر کنید.`,
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const hourlyCount = await this.redis.increment(`otp:hourly:${channel}:${value}`, 3600);
    if (hourlyCount > maxPerHour) {
      throw new HttpException(
        {
          code: 'OTP_RATE_LIMITED',
          message: 'کدهای درخواستی برای این حساب بیش از حد مجاز است. بعداً دوباره تلاش کنید.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const challengeId = randomUUID();
    const fallbackCode = randomDigits(OTP_LENGTH);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    // The SMS provider may generate the code itself (Melipayamak OTP service),
    // so hash whatever code was actually delivered.
    let delivered: { code: string; delivery: OtpDelivery };
    try {
      delivered = await this.deliver(channel, value, fallbackCode, via);
    } catch (error) {
      await this.redis.delete(cooldownKey).catch(() => undefined);
      throw error;
    }
    const { code, delivery } = delivered;

    try {
      await this.prisma.otpCode.create({
        data: {
          id: challengeId,
          channel,
          identifier: value,
          codeHash: hmacSha256(`${challengeId}:${code}`, this.pepperValue),
          purpose: 'LOGIN',
          maxAttempts,
          expiresAt,
        },
      });
    } catch (error) {
      await this.redis.delete(cooldownKey).catch(() => undefined);
      throw error;
    }

    return {
      challengeId,
      channel,
      delivery,
      expiresInSeconds: ttlSeconds,
      resendAfterSeconds: cooldownSeconds,
    };
  }

  /**
   * For phone identifiers, try Bale first (unless the user explicitly asked for
   * SMS) and fall back to SMS when they have not started the bot.
   */
  private async deliver(
    channel: OtpChannel,
    value: string,
    fallbackCode: string,
    via: OtpVia,
  ): Promise<{ code: string; delivery: OtpDelivery }> {
    if (channel === 'SMS' && via !== 'sms') {
      if (this.notifications.baleConfigured) {
        try {
          await this.notifications.sendOtpViaBale(value, fallbackCode);
          return { code: fallbackCode, delivery: 'BALE' };
        } catch (error) {
          if (via === 'bale') throw error;
          // Otherwise fall through to SMS.
        }
      } else if (via === 'bale') {
        // Throws BALE_NOT_CONFIGURED with a clear message.
        await this.notifications.sendOtpViaBale(value, fallbackCode);
      }
    }

    const code = await this.notifications.sendOtp(channel, value, fallbackCode);
    return { code, delivery: channel === 'SMS' ? 'SMS' : 'EMAIL' };
  }

  async verify(challengeId: string, code: string): Promise<User> {
    const record = await this.prisma.otpCode.findUnique({ where: { id: challengeId } });

    if (!record || record.consumedAt || record.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException({
        code: 'OTP_INVALID_OR_EXPIRED',
        message: 'این کد تأیید نامعتبر یا منقضی شده است.',
      });
    }

    if (record.attempts >= record.maxAttempts) {
      throw new HttpException(
        {
          code: 'OTP_ATTEMPTS_EXCEEDED',
          message: 'تعداد تلاش‌های نادرست بیش از حد مجاز است. کد جدید درخواست کنید.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const expected = hmacSha256(`${record.id}:${code}`, this.pepperValue);
    if (!safeEqualHex(record.codeHash, expected)) {
      const updated = await this.prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true, maxAttempts: true },
      });
      throw new UnauthorizedException({
        code: 'OTP_INVALID',
        message: 'کد تأیید نادرست است.',
        remainingAttempts: Math.max(updated.maxAttempts - updated.attempts, 0),
      });
    }

    const consumed = await this.prisma.otpCode.updateMany({
      where: { id: record.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) {
      throw new UnauthorizedException({
        code: 'OTP_ALREADY_USED',
        message: 'این کد تأیید قبلاً استفاده شده است.',
      });
    }

    return this.upsertVerifiedUser(record.channel, record.identifier);
  }

  private async upsertVerifiedUser(channel: OtpChannel, identifier: string): Promise<User> {
    const now = new Date();

    const user =
      channel === 'SMS'
        ? await this.prisma.user.upsert({
            where: { phone: identifier },
            create: { phone: identifier, phoneVerifiedAt: now },
            update: { phoneVerifiedAt: now },
          })
        : await this.prisma.user.upsert({
            where: { email: identifier },
            create: { email: identifier, emailVerifiedAt: now },
            update: { emailVerifiedAt: now },
          });

    if (!user.isActive) {
      throw new ForbiddenException({
        code: 'ACCOUNT_DISABLED',
        message: 'این حساب غیرفعال شده است.',
      });
    }

    if (now.getTime() - user.createdAt.getTime() < 5_000) {
      try {
        await this.notifications.notify({
          userId: user.id,
          type: 'SYSTEM',
          title: 'به شمالی‌کارد خوش آمدید',
          body: 'برای شروع، کسب‌وکار خود را بسازید و برای تأیید ارسال کنید.',
          link: '/dashboard',
        });
        await this.notifications.notifyAdmins({
          type: 'SYSTEM',
          title: 'کاربر جدید ثبت‌نام کرد',
          body: identifier,
          link: `/admin/users/${user.id}`,
        });
      } catch {
        // A notification failure must never block sign-in.
      }
    }

    return user;
  }
}
