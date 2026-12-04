import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import type { AuditLogQueryDto } from './dto/audit-log-query.dto';

export interface AuditRecordInput {
  requestId?: string | null;
  userId?: string | null;
  userRole?: string | null;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  ip?: string | null;
  userAgent?: string | null;
  action?: string | null;
}

interface AuditRecord extends AuditRecordInput {
  createdAt: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  private readonly enabled: boolean;
  private readonly logDir?: string;
  private dirReady?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.enabled = config.get<string>('AUDIT_LOG_ENABLED', 'true') !== 'false';
    this.logDir = config.get<string>('AUDIT_LOG_DIR') || undefined;
  }

  /** Fire-and-forget: never blocks or breaks the response path. */
  record(input: AuditRecordInput): void {
    if (!this.enabled) return;
    const entry: AuditRecord = { ...input, createdAt: new Date().toISOString() };
    void this.persist(entry);
    if (this.logDir) void this.appendToFile(entry);
  }

  async list(query: AuditLogQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const where: Prisma.AuditLogWhereInput = {};

    if (query.method) where.method = query.method;
    if (query.statusCode) where.statusCode = query.statusCode;
    if (query.userId) where.userId = query.userId;
    if (query.search) where.path = { contains: query.search, mode: 'insensitive' };
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt.gte = new Date(query.from);
      if (query.to) where.createdAt.lte = new Date(query.to);
    }

    const [total, items] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { items, total, page, pageSize };
  }

  private async persist(entry: AuditRecord): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          requestId: entry.requestId ?? null,
          userId: entry.userId ?? null,
          userRole: entry.userRole ?? null,
          method: entry.method,
          path: entry.path,
          statusCode: entry.statusCode,
          durationMs: entry.durationMs,
          ip: entry.ip ?? null,
          userAgent: entry.userAgent ?? null,
          action: entry.action ?? null,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to persist audit log for ${entry.method} ${entry.path}: ${describe(error)}`,
      );
    }
  }

  private async appendToFile(entry: AuditRecord): Promise<void> {
    try {
      await this.ensureLogDir();
      const file = join(this.logDir!, `audit-${entry.createdAt.slice(0, 10)}.jsonl`);
      await appendFile(file, `${JSON.stringify(entry)}\n`, 'utf8');
    } catch (error) {
      this.logger.warn(`Failed to write audit log file: ${describe(error)}`);
    }
  }

  private ensureLogDir(): Promise<void> {
    this.dirReady ??= mkdir(this.logDir!, { recursive: true }).then(() => undefined);
    return this.dirReady;
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
