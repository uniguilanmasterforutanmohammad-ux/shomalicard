import { describe, expect, it, vi } from 'vitest';
import { AuditService } from './audit.service';

function createService(config: Record<string, string> = {}) {
  const prisma = {
    auditLog: {
      create: vi.fn().mockResolvedValue({}),
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
  const configService = {
    get: vi.fn((key: string, fallback?: unknown) => config[key] ?? fallback),
  };
  return {
    service: new AuditService(prisma as never, configService as never),
    prisma,
  };
}

describe('AuditService', () => {
  it('persists a record for every action', async () => {
    const { service, prisma } = createService();

    service.record({
      method: 'POST',
      path: '/api/v1/businesses',
      statusCode: 201,
      durationMs: 12,
      userId: 'user-1',
      userRole: 'USER',
      action: 'CREATE /api/v1/businesses',
    });

    await vi.waitFor(() => expect(prisma.auditLog.create).toHaveBeenCalledTimes(1));
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        method: 'POST',
        path: '/api/v1/businesses',
        statusCode: 201,
        durationMs: 12,
        userId: 'user-1',
        userRole: 'USER',
      }),
    });
  });

  it('does nothing when logging is disabled', async () => {
    const { service, prisma } = createService({ AUDIT_LOG_ENABLED: 'false' });

    service.record({ method: 'GET', path: '/api/v1/businesses', statusCode: 200, durationMs: 3 });
    await Promise.resolve();

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('applies filters and pagination when listing', async () => {
    const { service, prisma } = createService();

    await service.list({
      page: 2,
      pageSize: 10,
      method: 'DELETE',
      statusCode: 403,
      userId: 'user-9',
      search: '/admin',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-02T00:00:00.000Z',
    });

    const expectedWhere = {
      method: 'DELETE',
      statusCode: 403,
      userId: 'user-9',
      path: { contains: '/admin', mode: 'insensitive' },
      createdAt: {
        gte: new Date('2026-12-01T00:00:00.000Z'),
        lte: new Date('2026-12-02T00:00:00.000Z'),
      },
    };
    expect(prisma.auditLog.count).toHaveBeenCalledWith({ where: expectedWhere });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
      where: expectedWhere,
      orderBy: { createdAt: 'desc' },
      skip: 10,
      take: 10,
    });
  });
});
