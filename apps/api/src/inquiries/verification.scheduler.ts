import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VerificationService } from './verification.service';

/**
 * Periodically fails verification requests that have been stuck in PROCESSING
 * past the configured timeout, so the UI stops spinning forever and the user
 * can retry the remaining inquiries.
 */
@Injectable()
export class VerificationScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(VerificationScheduler.name);
  private timer?: NodeJS.Timeout;
  private ticking = false;

  constructor(
    private readonly verifications: VerificationService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.tick(), 60_000);
    this.timer.unref?.();
    void this.tick();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const timeout = this.config.get<number>('VERIFICATION_PROCESSING_TIMEOUT_SECONDS') ?? 180;
      const failed = await this.verifications.failStaleProcessing(timeout);
      if (failed > 0) {
        this.logger.warn(`Marked ${failed} stale verification request(s) as failed`);
      }
    } catch (error) {
      this.logger.warn(
        `Verification timeout sweep failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.ticking = false;
    }
  }
}
