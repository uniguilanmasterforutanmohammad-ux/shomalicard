import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { AuditService } from './audit.service';

type RequestWithUser = Request & { user?: AuthUser };

const SKIP_PREFIXES = ['/api/v1/health', '/docs'];

const VERBS: Record<string, string> = {
  POST: 'CREATE',
  PUT: 'UPDATE',
  PATCH: 'UPDATE',
  DELETE: 'DELETE',
};

@Injectable()
export class AuditMiddleware implements NestMiddleware {
  constructor(private readonly audit: AuditService) {}

  use(request: RequestWithUser, response: Response, next: NextFunction): void {
    if (request.method === 'OPTIONS') {
      next();
      return;
    }

    const startedAt = process.hrtime.bigint();

    response.on('finish', () => {
      const path = request.originalUrl.split('?')[0] || request.path;
      if (SKIP_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return;

      const durationMs = Math.max(0, Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6));
      this.audit.record({
        requestId: header(request, 'x-request-id'),
        userId: request.user?.id ?? null,
        userRole: request.user?.role ?? null,
        method: request.method,
        path,
        statusCode: response.statusCode,
        durationMs,
        ip: request.ip ?? null,
        userAgent: header(request, 'user-agent'),
        action: `${VERBS[request.method] ?? 'READ'} ${path}`,
      });
    });

    next();
  }
}

function header(request: Request, name: string): string | null {
  const value = request.headers[name];
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}
