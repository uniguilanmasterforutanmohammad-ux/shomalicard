import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface PayPingProductInput {
  title: string;
  description?: string | null;
  amount: number;
  defineAmountByUser?: boolean;
  quantity?: number;
  haveTax?: boolean;
  unlimited?: boolean;
  imageLink?: string | null;
}

export interface PayPingProduct extends PayPingProductInput {
  code: string;
  isActive?: boolean;
}

export interface PayPingPaymentInput {
  amount: number;
  returnUrl: string;
  payerIdentity?: string | null;
  payerName?: string | null;
  description?: string | null;
  clientRefId: string;
  isReversible?: boolean;
}

export interface PayPingPayment {
  paymentCode: string;
  url: string;
  amount: number;
  payerWage?: number;
  businessWage?: number;
  gatewayAmount?: number;
  paypingVat?: number;
}

export interface PayPingVerifyInput {
  paymentRefId: number;
  paymentCode: string;
  amount: number;
}

export interface PayPingVerifyResult {
  amount: number;
  clientRefId: string | null;
  paymentRefId: number;
  code: string | null;
  cardNumber?: string | null;
  cardHashPan?: string | null;
  payedDate?: string | null;
  alreadyVerified?: boolean;
}

interface PayPingProblem {
  title?: string;
  detail?: string;
  status?: number;
  metaData?: {
    code?: number;
    errors?: { message?: string }[];
    message?: unknown;
  };
}

const PERSIAN_PATTERN = /[\u0600-\u06FF]/;

@Injectable()
export class PayPingClient {
  private readonly logger = new Logger(PayPingClient.name);
  private readonly baseUrl: string;
  private readonly token: string | null;

  constructor(config: ConfigService) {
    this.baseUrl = config
      .get<string>('PAYPING_BASE_URL', 'https://api.payping.ir')
      .replace(/\/+$/, '');
    this.token = config.get<string>('PAYPING_TOKEN')?.trim() || null;
  }

  get configured(): boolean {
    return this.token !== null;
  }

  createProduct(input: PayPingProductInput): Promise<{ code: string }> {
    return this.request<{ code: string }>('POST', '/v1/product', this.productBody(input));
  }

  updateProduct(code: string, input: PayPingProductInput): Promise<void> {
    return this.request<void>('PUT', '/v1/product', {
      code,
      ...this.productBody(input),
    });
  }

  listProducts(params: { offset?: number; limit?: number; search?: string } = {}) {
    const query = new URLSearchParams();
    query.set('offset', String(params.offset ?? 0));
    query.set('limit', String(params.limit ?? 50));
    if (params.search) query.set('search', params.search);
    return this.request<PayPingProduct[]>('GET', `/v1/product/List?${query.toString()}`);
  }

  getProduct(code: string): Promise<PayPingProduct> {
    return this.request<PayPingProduct>('GET', `/v1/product/${encodeURIComponent(code)}`);
  }

  deleteProduct(code: string): Promise<void> {
    return this.request<void>('DELETE', `/v1/product/${encodeURIComponent(code)}`);
  }

  createPayment(input: PayPingPaymentInput): Promise<PayPingPayment> {
    return this.request<PayPingPayment>('POST', '/v3/pay', {
      amount: Math.round(input.amount),
      returnUrl: input.returnUrl,
      clientRefId: input.clientRefId,
      isReversible: input.isReversible ?? false,
      ...(input.payerIdentity ? { payerIdentity: input.payerIdentity } : {}),
      ...(input.payerName ? { payerName: input.payerName } : {}),
      ...(input.description ? { description: input.description } : {}),
    });
  }

  async verifyPayment(input: PayPingVerifyInput): Promise<PayPingVerifyResult> {
    const result = await this.request<{
      amount: number;
      clientRefId?: string | null;
      paymentRefId: number;
      code?: string | null;
      cardNumber?: string | null;
      cardHashPan?: string | null;
      payedDate?: string | null;
      alreadyVerified?: boolean;
    }>('POST', '/v3/pay/verify', {
      paymentRefId: input.paymentRefId,
      paymentCode: input.paymentCode,
      amount: Math.round(input.amount),
    });

    return {
      amount: Number(result.amount),
      clientRefId: result.clientRefId ?? null,
      paymentRefId: Number(result.paymentRefId),
      code: result.code ?? null,
      cardNumber: result.cardNumber ?? null,
      cardHashPan: result.cardHashPan ?? null,
      payedDate: result.payedDate ?? null,
      alreadyVerified: result.alreadyVerified ?? false,
    };
  }

  private productBody(input: PayPingProductInput) {
    return {
      title: input.title,
      amount: Math.round(input.amount),
      defineAmountByUser: input.defineAmountByUser ?? false,
      quantity: input.quantity ?? 1,
      haveTax: input.haveTax ?? false,
      unlimited: input.unlimited ?? true,
      ...(input.description ? { description: input.description } : {}),
      ...(input.imageLink ? { imageLink: input.imageLink } : {}),
    };
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!this.token) {
      throw new BadGatewayException({
        code: 'PAYPING_NOT_CONFIGURED',
        message: 'درگاه پی‌پینگ پیکربندی نشده است. توکن PAYPING_TOKEN را تنظیم کنید.',
      });
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      this.logger.error(`PayPing request failed: ${method} ${path}`, error as Error);
      throw new BadGatewayException({
        code: 'PAYPING_UNREACHABLE',
        message: 'ارتباط با پی‌پینگ برقرار نشد. کمی بعد دوباره تلاش کنید.',
      });
    }

    const text = await response.text();
    const payload = text ? safeJson(text) : null;

    if (response.ok) {
      return payload as T;
    }

    if (response.status === 409 && isAlreadyVerified(payload)) {
      return {
        amount: 0,
        clientRefId: null,
        paymentRefId: 0,
        code: null,
        alreadyVerified: true,
      } as T;
    }

    const message =
      payPingMessage(payload) ??
      `درخواست پی‌پینگ ناموفق بود (کد ${response.status.toLocaleString('fa-IR')}).`;
    this.logger.warn(`PayPing ${method} ${path} -> ${response.status}: ${message}`);
    throw new BadGatewayException({
      code: 'PAYPING_ERROR',
      message,
      status: response.status,
    });
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function payPingMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const problem = payload as PayPingProblem;
  const detail = problem.detail ?? '';
  if (/client ip is not allowed/i.test(detail)) {
    return 'IP سرور شما در پی‌پینگ مجاز نیست. آن را به فهرست IPهای مجاز پنل پی‌پینگ اضافه کنید.';
  }
  const errors = problem.metaData?.errors
    ?.map((error) => error.message?.trim())
    .filter((message): message is string => Boolean(message));
  if (errors && errors.length > 0) return errors.join('؛ ');
  if (detail && PERSIAN_PATTERN.test(detail)) return detail;
  if (problem.title && PERSIAN_PATTERN.test(problem.title)) return problem.title;
  // Product endpoints return a map of code -> message, e.g.
  // { "8LhG": "آیتم‌مالی با این کد موجود نمی‌باشد" }.
  for (const value of Object.values(payload as Record<string, unknown>)) {
    if (typeof value === 'string' && value.trim() && PERSIAN_PATTERN.test(value)) {
      return value.trim();
    }
  }
  return null;
}

function isAlreadyVerified(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return (payload as PayPingProblem).metaData?.code === 110;
}

/**
 * True when PayPing rejected an update because the stored product code no
 * longer exists in this account (stale mapping, changed token, deleted item).
 * Callers should fall back to creating a fresh product.
 */
export function isMissingProductError(error: unknown): boolean {
  if (!(error instanceof BadGatewayException)) return false;
  const response = error.getResponse();
  const message =
    typeof response === 'string'
      ? response
      : ((response as { message?: unknown })?.message ?? '');
  return /موجود نمی‌باشد|not found|does not exist/i.test(String(message));
}
