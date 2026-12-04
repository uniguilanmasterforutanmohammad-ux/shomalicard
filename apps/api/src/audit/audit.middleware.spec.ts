import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { AuditMiddleware } from './audit.middleware';

function setup(overrides: Record<string, unknown> = {}) {
  const audit = { record: vi.fn() };
  const middleware = new AuditMiddleware(audit as never);
  const response = Object.assign(new EventEmitter(), { statusCode: 200 });
  const request = {
    method: 'POST',
    originalUrl: '/api/v1/businesses?x=1',
    path: '/api/v1/businesses',
    headers: { 'x-request-id': 'req-1', 'user-agent': 'vitest' },
    ip: '127.0.0.1',
    user: { id: 'user-1', role: 'USER', sessionId: 'session-1' },
    ...overrides,
  };
  const next = vi.fn();
  return { audit, middleware, request, response, next };
}

describe('AuditMiddleware', () => {
  it('records the authenticated action after the response finishes', () => {
    const { audit, middleware, request, response, next } = setup();

    middleware.use(request as never, response as never, next);
    expect(next).toHaveBeenCalledTimes(1);

    response.emit('finish');

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: 'req-1',
        userId: 'user-1',
        userRole: 'USER',
        method: 'POST',
        path: '/api/v1/businesses',
        statusCode: 200,
        ip: '127.0.0.1',
        userAgent: 'vitest',
        action: 'CREATE /api/v1/businesses',
      }),
    );
  });

  it('skips health checks', () => {
    const { audit, middleware, request, response, next } = setup({
      method: 'GET',
      originalUrl: '/api/v1/health',
      path: '/api/v1/health',
    });

    middleware.use(request as never, response as never, next);
    response.emit('finish');

    expect(audit.record).not.toHaveBeenCalled();
  });

  it('ignores CORS preflight requests', () => {
    const { audit, middleware, request, response, next } = setup({ method: 'OPTIONS' });

    middleware.use(request as never, response as never, next);
    response.emit('finish');

    expect(next).toHaveBeenCalledTimes(1);
    expect(audit.record).not.toHaveBeenCalled();
  });
});
