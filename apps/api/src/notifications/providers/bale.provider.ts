import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';

const BALE_SEND_URL = 'https://safir.bale.ai/api/v3/send_message';

/**
 * Bale Safir messenger delivery. The OTP is sent as a secure one-time message
 * to the phone number, but only works for users who have started the bot.
 */
@Injectable()
export class BaleProvider {
  private readonly logger = new Logger(BaleProvider.name);
  private readonly apiKey: string | null;
  private readonly botId: number | null;

  constructor(private readonly config: ConfigService) {
    this.apiKey = config.get<string>('BALE_API_SHOMALICARDBOT')?.trim() || null;
    this.botId = config.get<number>('BOT_ID') ?? null;
  }

  get configured(): boolean {
    return Boolean(this.apiKey && this.botId);
  }

  async sendOtp(phone: string, code: string): Promise<void> {
    if (!this.apiKey || !this.botId) {
      throw new ServiceUnavailableException({
        code: 'BALE_NOT_CONFIGURED',
        message: 'ارسال از طریق پیام‌رسان بله پیکربندی نشده است.',
      });
    }

    const response = await fetch(BALE_SEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-access-key': this.apiKey,
      },
      body: JSON.stringify({
        request_id: randomUUID(),
        bot_id: this.botId,
        phone_number: phone.replace(/^\+/, ''),
        message_data: { otp_message: { otp: code } },
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      this.logger.error(`Bale send_message responded ${response.status}: ${detail.slice(0, 500)}`);
      throw new ServiceUnavailableException({
        code: 'BALE_SEND_FAILED',
        message: 'ارسال کد از طریق بله ممکن نشد.',
      });
    }
  }
}
