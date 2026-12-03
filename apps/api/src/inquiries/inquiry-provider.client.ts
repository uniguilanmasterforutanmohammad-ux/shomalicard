import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { InquiryProvider } from '@prisma/client';

export interface InquiryCallResult {
  ok: boolean;
  data: unknown;
  error?: string;
  status: number;
  failureKind?: 'TECHNICAL' | 'REJECTED';
}

@Injectable()
export class InquiryProviderClient {
  private readonly logger = new Logger(InquiryProviderClient.name);
  private readonly apiIrBase: string;
  private readonly apiIrToken: string | null;
  private readonly zohalBase: string;
  private readonly zohalToken: string | null;

  constructor(config: ConfigService) {
    this.apiIrBase = (
      config.get<string>('API_IR_BASE_URL') ?? 'https://s.api.ir'
    ).replace(/\/+$/, '');
    this.apiIrToken = config.get<string>('API_KEY_API.IR')?.trim() || null;
    this.zohalBase = (
      config.get<string>('ZOHAL_BASE_URL') ?? 'https://service.zohal.io'
    ).replace(/\/+$/, '');
    this.zohalToken = config.get<string>('ZOHAL_TOKEN')?.trim() || null;
  }

  configured(provider: InquiryProvider): boolean {
    return provider === 'API_IR' ? Boolean(this.apiIrToken) : Boolean(this.zohalToken);
  }

  async call(
    provider: InquiryProvider,
    code: string,
    input: Record<string, unknown>,
  ): Promise<InquiryCallResult> {
    const { url, token } = this.endpoint(provider, code);
    if (!token) {
      throw new BadGatewayException({
        code: 'INQUIRY_PROVIDER_NOT_CONFIGURED',
        message:
          provider === 'API_IR'
            ? 'کلید API.ir پیکربندی نشده است.'
            : 'توکن زحل پیکربندی نشده است.',
      });
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ارتباط با سرویس استعلام برقرار نشد.';
      this.logger.warn(`Inquiry request failed (${provider}/${code}): ${message}`);
      return { ok: false, data: null, error: message, status: 0, failureKind: 'TECHNICAL' };
    }

    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }

    if (!response.ok) {
      return {
        ok: false,
        data,
        error: this.extractError(data) ?? `سرویس استعلام خطا داد (${response.status}).`,
        status: response.status,
        failureKind: isRejectedStatus(response.status) ? 'REJECTED' : 'TECHNICAL',
      };
    }

    const businessError = this.extractBusinessError(data);
    if (businessError) {
      return {
        ok: false,
        data,
        error: businessError,
        status: response.status,
        failureKind: 'REJECTED',
      };
    }

    const negative = this.extractNegativeResult(data);
    if (negative) {
      return { ok: false, data, error: negative, status: response.status, failureKind: 'REJECTED' };
    }

    return { ok: true, data, status: response.status };
  }

  private endpoint(provider: InquiryProvider, code: string): { url: string; token: string | null } {
    if (provider === 'API_IR') {
      return { url: `${this.apiIrBase}/api/sw1/${code}`, token: this.apiIrToken };
    }
    const path = code.startsWith('/') ? code : `/${code}`;
    return { url: `${this.zohalBase}${path}`, token: this.zohalToken };
  }

  private extractError(data: unknown): string | null {
    if (!data || typeof data !== 'object') return null;
    const record = data as Record<string, unknown>;
    for (const key of ['message', 'error', 'detail', 'title']) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return value;
    }
    return null;
  }

  private extractBusinessError(data: unknown): string | null {
    if (!data || typeof data !== 'object') return null;
    const record = data as Record<string, unknown>;
    if (record.success === false || record.isSuccess === false) {
      return this.extractError(data) ?? 'استعلام ناموفق بود.';
    }
    const status = record.status;
    if (typeof status === 'number' && status >= 400) {
      return this.extractError(data) ?? 'استعلام ناموفق بود.';
    }
    return null;
  }

  /**
   * Providers answer 200 even when the submitted identity does not match.
   * Zohal uses `response_body.data.matched`, API.ir uses `data: false`.
   */
  private extractNegativeResult(data: unknown): string | null {
    if (!data || typeof data !== 'object') return null;
    const record = data as Record<string, unknown>;
    const body =
      record.response_body && typeof record.response_body === 'object'
        ? (record.response_body as Record<string, unknown>)
        : null;
    const payload =
      body?.data && typeof body.data === 'object'
        ? (body.data as Record<string, unknown>)
        : record.data && typeof record.data === 'object'
          ? (record.data as Record<string, unknown>)
          : null;
    if (payload?.matched === false) {
      return 'اطلاعات وارد شده با سوابق مطابقت ندارد.';
    }
    if (record.success === true && record.data === false) {
      return 'اطلاعات وارد شده با سوابق مطابقت ندارد.';
    }
    return null;
  }
}

/**
 * 400/422 mean the provider understood the request but rejected the submitted
 * data (mismatch or invalid values). Anything else (404, 401, 5xx, network) is
 * a technical failure and must not be charged again.
 */
function isRejectedStatus(status: number): boolean {
  return status === 400 || status === 422;
}
