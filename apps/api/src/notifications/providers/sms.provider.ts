import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toIranLocalPhone } from '../../common/utils/identifier';

const MELIPAYAMAK_OTP_URL = 'https://console.melipayamak.com/api/send/otp';
const MELIPAYAMAK_SHARED_URL = 'https://console.melipayamak.com/api/send/shared';
const MELIPAYAMAK_SUCCESS_STATUS = 'عملیات موفق';

interface MelipayamakOtpResponse {
  code?: string;
  status?: string;
}

@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);

  constructor(private readonly config: ConfigService) {}

  /**
   * Sends a one-time code and returns the code that was actually delivered.
   *
   * The Melipayamak OTP service generates the code itself and returns it in the
   * response, so the caller must store the returned value to verify the user.
   * The shared/pattern API instead sends a caller-supplied code, which is
   * returned unchanged. Without credentials the supplied code is only logged
   * outside production.
   */
  async sendOtp(phone: string, code: string): Promise<string> {
    const otpToken = this.config.get<string>('MELIPAYAMAK_OTP_TOKEN');
    if (otpToken) {
      return this.sendViaOtpService(otpToken, phone);
    }

    const sharedToken = this.config.get<string>('MELIPAYAMAK_SHARED_TOKEN');
    const bodyId = this.config.get<number>('MELIPAYAMAK_OTP_BODY_ID');

    if (sharedToken && bodyId) {
      await this.sendViaShared(sharedToken, bodyId, phone, code);
      return code;
    }

    if (this.config.get<string>('NODE_ENV') === 'production') {
      throw new ServiceUnavailableException({
        code: 'SMS_PROVIDER_NOT_CONFIGURED',
        message: 'ارسال پیامک پیکربندی نشده است.',
      });
    }

    this.logger.warn(`[dev] SMS OTP for ${phone}: ${code}`);
    return code;
  }

  private async sendViaOtpService(token: string, phone: string): Promise<string> {
    const response = await fetch(`${MELIPAYAMAK_OTP_URL}/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: toIranLocalPhone(phone) }),
      signal: AbortSignal.timeout(10_000),
    });

    const detail = await response.text().catch(() => '');

    if (!response.ok) {
      this.logger.error(`Melipayamak OTP responded ${response.status}: ${detail.slice(0, 500)}`);
      throw new ServiceUnavailableException({
        code: 'SMS_SEND_FAILED',
        message: 'ارسال کد تأیید ممکن نشد. لطفاً دوباره تلاش کنید.',
      });
    }

    let payload: MelipayamakOtpResponse;
    try {
      payload = JSON.parse(detail) as MelipayamakOtpResponse;
    } catch {
      this.logger.error(`Melipayamak OTP returned invalid JSON: ${detail.slice(0, 500)}`);
      throw new ServiceUnavailableException({
        code: 'SMS_SEND_FAILED',
        message: 'ارسال کد تأیید ممکن نشد. لطفاً دوباره تلاش کنید.',
      });
    }

    if (payload.status !== MELIPAYAMAK_SUCCESS_STATUS || !payload.code) {
      this.logger.error(`Melipayamak OTP rejected: ${detail.slice(0, 500)}`);
      throw new ServiceUnavailableException({
        code: 'SMS_SEND_FAILED',
        message: 'ارسال کد تأیید ممکن نشد. لطفاً دوباره تلاش کنید.',
      });
    }

    return payload.code;
  }

  private async sendViaShared(
    token: string,
    bodyId: number,
    phone: string,
    code: string,
  ): Promise<void> {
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
