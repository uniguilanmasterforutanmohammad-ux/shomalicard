import { Module, forwardRef } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { PayPingModule } from '../payping/payping.module';
import { AdminInquiriesController } from './admin-inquiries.controller';
import { InquiryProviderClient } from './inquiry-provider.client';
import { VerificationController } from './verification.controller';
import { VerificationScheduler } from './verification.scheduler';
import { VerificationService } from './verification.service';

@Module({
  imports: [NotificationsModule, PayPingModule, forwardRef(() => PaymentsModule)],
  controllers: [VerificationController, AdminInquiriesController],
  providers: [InquiryProviderClient, VerificationService, VerificationScheduler],
  exports: [VerificationService, InquiryProviderClient],
})
export class InquiriesModule {}
