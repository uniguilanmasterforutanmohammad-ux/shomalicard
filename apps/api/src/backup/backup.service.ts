import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import type { BackupSettingsDto, CreateBackupDto } from './dto/backup.dto';

const ARCHIVE_PATTERN = /^site-\d{8}T\d{6}Z\.tar\.gz$/;
const SETTINGS_KEY = 'backup.auto';
const LAST_RUN_KEY = 'backup.lastRun';
const LAST_AUTO_KEY = 'backup.lastAutoRun';

export interface BackupItem {
  id: string;
  size: number;
  createdAt: string;
  hasChecksum: boolean;
  sources: ('local' | 'drive')[];
}

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly databaseUrl: string;
  private readonly backupDir: string;
  private readonly driveDir: string;
  private readonly driveEnabled: boolean;
  private readonly driveSentinel: string;
  private readonly keepLocal: number;
  private readonly keepDrive: number;
  private readonly timeZone: string;
  private readonly defaultAutoEnabled: boolean;
  private readonly defaultAutoHour: number;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    config: ConfigService,
  ) {
    this.databaseUrl = config.getOrThrow<string>('DATABASE_URL').split('?')[0];
    this.backupDir = resolve(config.get<string>('BACKUP_DIR') ?? join(process.cwd(), 'backups'));
    this.driveDir = resolve(config.get<string>('BACKUP_DRIVE_DIR') ?? '/backups-drive');
    this.driveEnabled = config.get<string>('BACKUP_DRIVE_ENABLED', 'false') === 'true';
    this.driveSentinel = config.get<string>('BACKUP_DRIVE_SENTINEL') ?? '.shomalicard-drive';
    this.keepLocal = Number(config.get<string>('BACKUP_KEEP') ?? 14) || 14;
    this.keepDrive = Number(config.get<string>('BACKUP_DRIVE_KEEP') ?? 30) || 30;
    this.timeZone = config.get<string>('BACKUP_TIMEZONE') ?? 'Asia/Tehran';
    this.defaultAutoEnabled = config.get<string>('BACKUP_AUTO_ENABLED', 'false') === 'true';
    this.defaultAutoHour = Number(config.get<string>('BACKUP_AUTO_HOUR') ?? 3) || 3;
  }

  async create(options: CreateBackupDto = {}) {
    if (this.running) {
      throw new ConflictException({
        code: 'BACKUP_IN_PROGRESS',
        message: 'یک بکاپ در حال اجراست؛ کمی بعد دوباره تلاش کنید.',
      });
    }
    this.running = true;
    try {
      return await this.createInternal(options);
    } finally {
      this.running = false;
    }
  }

  async list(): Promise<BackupItem[]> {
    const merged = new Map<string, BackupItem>();
    for (const source of ['local', 'drive'] as const) {
      const dir = source === 'drive' ? this.driveDir : this.backupDir;
      let names: string[] = [];
      try {
        names = await readdir(dir);
      } catch {
        continue;
      }
      for (const name of names) {
        if (!ARCHIVE_PATTERN.test(name)) continue;
        const full = join(dir, name);
        const info = await stat(full).catch(() => null);
        if (!info?.isFile()) continue;
        const hasChecksum = await this.exists(`${full}.sha256`);
        const existing = merged.get(name);
        if (existing) {
          existing.sources.push(source);
        } else {
          merged.set(name, {
            id: name,
            size: info.size,
            createdAt: info.mtime.toISOString(),
            hasChecksum,
            sources: [source],
          });
        }
      }
    }
    return [...merged.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async status() {
    const [items, auto, lastRun, driveAvailable] = await Promise.all([
      this.list(),
      this.getSettings(),
      this.getSetting(LAST_RUN_KEY),
      this.isDriveReady(),
    ]);
    return {
      backupDir: this.backupDir,
      driveDir: this.driveDir,
      driveEnabled: this.driveEnabled,
      driveAvailable,
      keepLocal: this.keepLocal,
      keepDrive: this.keepDrive,
      timeZone: this.timeZone,
      auto,
      lastRun,
      count: items.length,
      totalSize: items.reduce((sum, item) => sum + item.size, 0),
    };
  }

  async getSettings(): Promise<{ enabled: boolean; hour: number }> {
    const value = (await this.getSetting(SETTINGS_KEY)) as {
      enabled?: boolean;
      hour?: number;
    } | null;
    return {
      enabled: value?.enabled ?? this.defaultAutoEnabled,
      hour: value?.hour ?? this.defaultAutoHour,
    };
  }

  async updateSettings(dto: BackupSettingsDto) {
    await this.setSetting(SETTINGS_KEY, { enabled: dto.enabled, hour: dto.hour });
    return this.getSettings();
  }

  async getLastAutoRun(): Promise<string | null> {
    const value = await this.getSetting(LAST_AUTO_KEY);
    return typeof value === 'string' ? value : null;
  }

  async markAutoRun(day: string): Promise<void> {
    await this.setSetting(LAST_AUTO_KEY, day);
  }

  currentHour(): number {
    return Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: this.timeZone,
        hour: '2-digit',
        hour12: false,
      }).format(new Date()),
    );
  }

  currentDay(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: this.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  async resolveArchive(id: string, source: 'local' | 'drive'): Promise<string> {
    if (!ARCHIVE_PATTERN.test(id)) throw new BadRequestException('شناسه بکاپ نامعتبر است.');
    if (source !== 'local' && source !== 'drive') {
      throw new BadRequestException('منبع بکاپ نامعتبر است.');
    }
    const path = join(source === 'drive' ? this.driveDir : this.backupDir, id);
    if (!(await this.exists(path))) throw new NotFoundException('بکاپ پیدا نشد.');
    return path;
  }

  async remove(id: string, source: 'local' | 'drive'): Promise<void> {
    const path = await this.resolveArchive(id, source);
    await unlink(path);
    await unlink(`${path}.sha256`).catch(() => undefined);
  }

  async restore(id: string, source: 'local' | 'drive', confirmation: string) {
    if (confirmation !== 'RESTORE') {
      throw new BadRequestException('برای ریستور باید عبارت RESTORE را وارد کنید.');
    }
    if (this.running) {
      throw new ConflictException({
        code: 'BACKUP_IN_PROGRESS',
        message: 'یک عملیات بکاپ/ریستور در حال اجراست.',
      });
    }

    const archive = await this.resolveArchive(id, source);
    await this.verifyChecksum(archive);

    this.running = true;
    const tmp = await mkdtemp(join(this.backupDir, '.restore-'));
    try {
      const safety = await this.createInternal({ copyToDrive: false });
      await this.run('tar', ['-C', tmp, '-xzf', archive]);

      await this.run('pg_restore', [
        '--clean',
        '--if-exists',
        '--no-owner',
        '--no-privileges',
        '--dbname',
        this.databaseUrl,
        join(tmp, 'db.dump'),
      ]);

      let objects = 0;
      const objectsArchive = join(tmp, 'minio-data.tar.gz');
      if (this.storage.configured && (await this.exists(objectsArchive))) {
        const objectsDir = join(tmp, 'objects');
        await mkdir(objectsDir, { recursive: true });
        await this.run('tar', ['-C', objectsDir, '-xzf', objectsArchive]);
        const existing = await this.storage.listAll();
        for (const item of existing) await this.storage.delete(item.key);
        objects = await this.uploadDirectory(objectsDir, '');
      }

      return { restored: id, safetyBackup: safety.id, objects };
    } finally {
      this.running = false;
      await rm(tmp, { recursive: true, force: true });
    }
  }

  private async createInternal(options: CreateBackupDto) {
    await mkdir(this.backupDir, { recursive: true });
    const stamp = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
    const tmp = await mkdtemp(join(this.backupDir, '.tmp-'));
    const archive = join(this.backupDir, `site-${stamp}.tar.gz`);

    try {
      const dbPath = join(tmp, 'db.dump');
      await this.run('pg_dump', [
        '--format=custom',
        '--no-owner',
        '--no-privileges',
        '--file',
        dbPath,
        this.databaseUrl,
      ]);

      let objects = 0;
      let objectsArchive: string | null = null;
      if (this.storage.configured) {
        const objectsDir = join(tmp, 'objects');
        await mkdir(objectsDir, { recursive: true });
        for (const item of await this.storage.listAll()) {
          const dest = this.safeJoin(objectsDir, item.key);
          await mkdir(dirname(dest), { recursive: true });
          await pipeline(await this.storage.download(item.key), createWriteStream(dest));
          objects += 1;
        }
        objectsArchive = join(tmp, 'minio-data.tar.gz');
        await this.run('tar', ['-C', objectsDir, '-czf', objectsArchive, '.']);
      }

      const manifest = {
        kind: 'shomalicard-site-backup',
        createdAt: new Date().toISOString(),
        version: await this.readVersion(),
        objects,
        checksums: {
          'db.dump': await this.hashFile(dbPath),
          'minio-data.tar.gz': objectsArchive ? await this.hashFile(objectsArchive) : null,
        },
      };
      await writeFile(join(tmp, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

      await this.run('tar', ['-C', tmp, '-czf', archive, '.']);
      const checksum = await this.hashFile(archive);
      await writeFile(`${archive}.sha256`, `${checksum}  ${basename(archive)}\n`);

      const sources: ('local' | 'drive')[] = ['local'];
      const copyToDrive = options.copyToDrive ?? true;
      if (copyToDrive && this.driveEnabled) {
        if (await this.isDriveReady()) {
          await copyFile(archive, join(this.driveDir, basename(archive)));
          await copyFile(`${archive}.sha256`, join(this.driveDir, `${basename(archive)}.sha256`));
          sources.push('drive');
        } else {
          this.logger.warn(`Backup drive is not available at ${this.driveDir}`);
        }
      }

      await this.prune(this.backupDir, this.keepLocal);
      if (sources.includes('drive')) await this.prune(this.driveDir, this.keepDrive);

      const info = await stat(archive);
      const result = {
        id: basename(archive),
        size: info.size,
        createdAt: info.mtime.toISOString(),
        objects,
        sources,
      };
      await this.setSetting(LAST_RUN_KEY, result);
      return result;
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  }

  private async verifyChecksum(archive: string): Promise<void> {
    const shaFile = `${archive}.sha256`;
    if (!(await this.exists(shaFile))) return;
    const expected = (await readFile(shaFile, 'utf8')).trim().split(/\s+/)[0];
    const actual = await this.hashFile(archive);
    if (expected !== actual) {
      throw new BadRequestException('چک‌سام بکاپ معتبر نیست؛ ریستور انجام نشد.');
    }
  }

  private async uploadDirectory(dir: string, prefix: string): Promise<number> {
    let count = 0;
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const key = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        count += await this.uploadDirectory(full, key);
      } else if (entry.isFile()) {
        await this.storage.upload(key, createReadStream(full));
        count += 1;
      }
    }
    return count;
  }

  private async prune(dir: string, keep: number): Promise<void> {
    let names: string[] = [];
    try {
      names = await readdir(dir);
    } catch {
      return;
    }
    const archives = names.filter((name) => ARCHIVE_PATTERN.test(name));
    const infos = await Promise.all(
      archives.map(async (name) => ({ name, info: await stat(join(dir, name)).catch(() => null) })),
    );
    const sorted = infos
      .filter((entry) => entry.info)
      .sort((a, b) => (b.info!.mtimeMs ?? 0) - (a.info!.mtimeMs ?? 0));
    for (const entry of sorted.slice(keep)) {
      await unlink(join(dir, entry.name)).catch(() => undefined);
      await unlink(join(dir, `${entry.name}.sha256`)).catch(() => undefined);
    }
  }

  private async getSetting(key: string): Promise<unknown> {
    const row = await this.prisma.adminSetting.findUnique({ where: { key } });
    return row?.value ?? null;
  }

  private async setSetting(key: string, value: unknown): Promise<void> {
    await this.prisma.adminSetting.upsert({
      where: { key },
      create: { key, value: value as never },
      update: { value: value as never },
    });
  }

  private async readVersion(): Promise<string> {
    try {
      const pkg = JSON.parse(await readFile(join(process.cwd(), 'package.json'), 'utf8'));
      return typeof pkg.version === 'string' ? pkg.version : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  private safeJoin(base: string, key: string): string {
    const dest = resolve(base, key);
    if (dest !== base && !dest.startsWith(`${base}${sep}`)) {
      throw new BadRequestException('کلید آبجکت نامعتبر است.');
    }
    return dest;
  }

  private async hashFile(path: string): Promise<string> {
    const hash = createHash('sha256');
    await pipeline(createReadStream(path), hash);
    return hash.digest('hex');
  }

  private async isDirectory(path: string): Promise<boolean> {
    return stat(path)
      .then((info) => info.isDirectory())
      .catch(() => false);
  }

  private async isDriveReady(): Promise<boolean> {
    return (
      (await this.isDirectory(this.driveDir)) &&
      (await this.exists(join(this.driveDir, this.driveSentinel)))
    );
  }

  private async exists(path: string): Promise<boolean> {
    return stat(path)
      .then(() => true)
      .catch(() => false);
  }

  private run(command: string, args: string[]): Promise<void> {
    return new Promise((resolvePromise, reject) => {
      const child = spawn(command, args, { stdio: ['ignore', 'ignore', 'pipe'] });
      let stderr = '';
      child.stderr.on('data', (chunk) => {
        stderr += String(chunk);
      });
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) resolvePromise();
        else reject(new Error(`${command} exited with ${code}: ${stderr.slice(-500)}`));
      });
    });
  }
}
