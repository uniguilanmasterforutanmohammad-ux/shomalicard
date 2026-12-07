import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { otpEmailTemplate } from '../templates/otp.template';

const TRANSIENT_ERROR_CODES = new Set([
  'EAI_AGAIN',
  'ETIMEDOUT',
  'ECONNRESET',
  'ESOCKET',
  'ECONNREFUSED',
]);

@Injectable()
export class EmailProvider {
  private readonly logger = new Logger(EmailProvider.name);
  private transporter: Transporter | null = null;

  constructor(private readonly config: ConfigService) {}

  async sendOtp(email: string, code: string, ttlMinutes: number): Promise<void> {
    const template = otpEmailTemplate(code, ttlMinutes);
    await this.send(email, {
      subject: template.subject,
      text: template.text,
      html: template.html,
    });
  }

  async sendEmail(to: string, subject: string, text: string, html?: string): Promise<void> {
    await this.send(to, { subject, text, html: html ?? text });
  }

  private async send(
    to: string,
    content: { subject: string; text: string; html: string },
  ): Promise<void> {
    const transporter = this.getTransporter();

    if (!transporter) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        throw new ServiceUnavailableException({
          code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
          message: 'ارسال ایمیل پیکربندی نشده است.',
        });
      }
      this.logger.warn(`[dev] Email to ${to}: ${content.subject}\n${content.text}`);
      return;
    }

    const message = {
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to,
      subject: content.subject,
      text: content.text,
      html: content.html,
    };

    for (let attempt = 1; ; attempt += 1) {
      try {
        await transporter.sendMail(message);
        return;
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (attempt < 2 && code && TRANSIENT_ERROR_CODES.has(code)) {
          this.logger.warn(
            `Chabokan SMTP transient failure (${code}), retrying: ${(error as Error).message}`,
          );
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        this.logger.error(`Chabokan SMTP send failed: ${(error as Error).message}`);
        throw new ServiceUnavailableException({
          code: 'EMAIL_SEND_FAILED',
          message: 'ارسال ایمیل ممکن نشد. لطفاً دوباره تلاش کنید.',
        });
      }
    }
  }

  private getTransporter(): Transporter | null {
    const host =
      this.config.get<string>('CHABOKAN_SMTP_HOST') ?? this.config.get<string>('MAIL_HOST');
    const user =
      this.config.get<string>('CHABOKAN_SMTP_USER') ?? this.config.get<string>('MAIL_USER');
    const pass =
      this.config.get<string>('CHABOKAN_SMTP_PASS') ?? this.config.get<string>('MAIL_PASSWORD');
    const port =
      this.config.get<number>('CHABOKAN_SMTP_PORT') ?? this.config.get<number>('MAIL_PORT') ?? 465;
    const secure = this.config.get<string>('MAIL_SECURE') === 'true' || port === 465;

    if (!host || !user || !pass) return null;

    this.transporter ??= nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      // Never let message content read local files or fetch remote URLs.
      disableFileAccess: true,
      disableUrlAccess: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
    });

    return this.transporter;
  }
}
