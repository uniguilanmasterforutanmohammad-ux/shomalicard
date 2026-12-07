import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ErrorPayload {
  message?: string | string[];
  error?: string;
  code?: string;
}

const STATUS_MESSAGES: Record<number, string> = {
  400: 'درخواست نامعتبر است.',
  401: 'برای انجام این عملیات باید وارد حساب خود شوید.',
  403: 'شما اجازه انجام این عملیات را ندارید.',
  404: 'مورد درخواستی پیدا نشد.',
  405: 'این روش درخواست مجاز نیست.',
  406: 'پاسخ قابل ارائه با این درخواست سازگار نیست.',
  408: 'زمان درخواست به پایان رسید.',
  409: 'تداخل در داده‌ها رخ داد.',
  410: 'این مورد دیگر در دسترس نیست.',
  413: 'حجم داده ارسالی بیش از حد مجاز است.',
  415: 'نوع داده ارسالی پشتیبانی نمی‌شود.',
  422: 'داده‌های ارسالی معتبر نیست.',
  429: 'تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.',
  500: 'خطای داخلی سرور رخ داد.',
  501: 'این قابلیت پیاده‌سازی نشده است.',
  502: 'سرویس بالادستی پاسخ معتبری نداد.',
  503: 'سرویس در حال حاضر در دسترس نیست.',
  504: 'زمان پاسخ سرویس به پایان رسید.',
};

const PERSIAN_PATTERN = /[\u0600-\u06FF]/;

function localizeMessage(message: string | string[], status: number): string | string[] {
  const fallback = STATUS_MESSAGES[status] ?? 'خطایی رخ داد. لطفاً دوباره تلاش کنید.';
  if (Array.isArray(message)) {
    return message.map((item) => (PERSIAN_PATTERN.test(item) ? item : fallback));
  }
  return PERSIAN_PATTERN.test(message) ? message : fallback;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | string[] = STATUS_MESSAGES[500];
    let code = 'INTERNAL_ERROR';
    let details: Record<string, unknown> | undefined;

    if (isHttp) {
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        message = payload;
        code = payload;
      } else if (payload && typeof payload === 'object') {
        const body = payload as ErrorPayload;
        message = body.message ?? exception.message;
        code =
          body.code ??
          (typeof body.error === 'string'
            ? body.error.toUpperCase().replace(/\s+/g, '_')
            : `HTTP_${status}`);
        const {
          message: _message,
          error: _error,
          code: _code,
          statusCode: _status,
          ...rest
        } = body as Record<string, unknown>;
        if (Object.keys(rest).length > 0) details = rest;
      }
    } else {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
        'UnhandledException',
      );
    }

    message = localizeMessage(message, status);

    // Extra exception payload fields are useful while developing but may leak
    // internal details, so they are omitted in production.
    const exposeDetails = process.env.NODE_ENV !== 'production';

    response.status(status).json({
      statusCode: status,
      code,
      message,
      path: request.originalUrl,
      requestId: request.headers['x-request-id'] ?? null,
      timestamp: new Date().toISOString(),
      ...(exposeDetails && details ? { details } : {}),
    });
  }
}
