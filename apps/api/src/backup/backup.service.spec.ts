import { BadRequestException } from '@nestjs/common';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BackupService } from './backup.service';

let root: string;
let backupDir: string;
let driveDir: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'backup-spec-'));
  backupDir = join(root, 'backups');
  driveDir = join(root, 'drive');
  await mkdir(backupDir, { recursive: true });
  await mkdir(driveDir, { recursive: true });
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

function createService() {
  const prisma = {
    adminSetting: {
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn().mockResolvedValue({}),
    },
  };
  const storage = {
    configured: false,
    listAll: vi.fn().mockResolvedValue([]),
    download: vi.fn(),
    upload: vi.fn(),
    delete: vi.fn(),
  };
  const values: Record<string, string> = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db?schema=public',
    BACKUP_DIR: backupDir,
    BACKUP_DRIVE_DIR: driveDir,
    BACKUP_DRIVE_ENABLED: 'true',
    BACKUP_KEEP: '14',
    BACKUP_DRIVE_KEEP: '30',
    BACKUP_TIMEZONE: 'Asia/Tehran',
  };
  const config = {
    getOrThrow: (key: string) => values[key],
    get: (key: string, fallback?: unknown) => values[key] ?? fallback,
  };
  return {
    service: new BackupService(prisma as never, storage as never, config as never),
    prisma,
    storage,
  };
}

describe('BackupService', () => {
  it('merges local and drive copies into one item', async () => {
    const name = 'site-20261204T200545Z.tar.gz';
    await writeFile(join(backupDir, name), 'local');
    await writeFile(join(driveDir, name), 'drive');
    const { service } = createService();

    const items = await service.list();

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: name, sources: ['local', 'drive'] });
  });

  it('rejects path traversal in backup ids', async () => {
    const { service } = createService();

    await expect(service.resolveArchive('../../etc/passwd', 'local')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('requires the RESTORE confirmation phrase', async () => {
    const name = 'site-20261204T200545Z.tar.gz';
    const { service } = createService();

    await expect(service.restore(name, 'local', 'yes')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns defaults and persists automatic settings', async () => {
    const { service, prisma } = createService();

    await expect(service.getSettings()).resolves.toEqual({ enabled: false, hour: 3 });
    await service.updateSettings({ enabled: true, hour: 5 });

    expect(prisma.adminSetting.upsert).toHaveBeenCalledWith({
      where: { key: 'backup.auto' },
      create: { key: 'backup.auto', value: { enabled: true, hour: 5 } },
      update: { value: { enabled: true, hour: 5 } },
    });
  });
});
