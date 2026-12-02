import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toIranLocalPhone } from '../../common/utils/identifier';

const MELIPAYAMAK_SHARED_URL = 'https://console.melipayamak.com/api/send/shared';

@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);

  constructor(private readonly config: ConfigService) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    const token = this.config.get<string>('MELIPAYAMAK_SHARED_TOKEN');
    const bodyId = this.config.get<number>('MELIPAYAMAK_OTP_BODY_ID');

    if (!token || !bodyId) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        throw new ServiceUnavailableException({
          code: 'SMS_PROVIDER_NOT_CONFIGURED',
          message: 'ارسال پیامک پیکربندی نشده است.',
        });
      }
      this.logger.warn(`[dev] SMS OTP for ${phone}: ${code}`);
      return;
    }

    const response = await fetch(`${MELIPAYAMAK_SHARED_URL}/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bodyId,
        to: toIranLocalPhone(phone),
        args: [code],
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      this.logger.error(`Melipayamak responded ${response.status}: ${detail.slice(0, 500)}`);
      throw new ServiceUnavailableException({
        code: 'SMS_SEND_FAILED',
        message: 'ارسال کد تأیید ممکن نشد. لطفاً دوباره تلاش کنید.',
      });
    }
  }
}
