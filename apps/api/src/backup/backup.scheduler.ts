import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { BackupService } from './backup.service';

@Injectable()
export class BackupScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BackupScheduler.name);
  private timer?: NodeJS.Timeout;
  private ticking = false;

  constructor(private readonly backup: BackupService) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.tick(), 60_000);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const settings = await this.backup.getSettings();
      if (!settings.enabled) return;
      if (this.backup.currentHour() !== settings.hour) return;

      const day = this.backup.currentDay();
      if ((await this.backup.getLastAutoRun()) === day) return;

      this.logger.log('Starting scheduled backup');
      await this.backup.create({ copyToDrive: true });
      await this.backup.markAutoRun(day);
      this.logger.log('Scheduled backup finished');
    } catch (error) {
      this.logger.warn(
        `Scheduled backup failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.ticking = false;
    }
  }
}
