import { Module, forwardRef } from '@nestjs/common';
import { InquiriesModule } from '../inquiries/inquiries.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

@Module({
  imports: [InquiriesModule, NotificationsModule, forwardRef(() => PaymentsModule)],
  controllers: [AccountController],
  providers: [AccountService],
  exports: [AccountService],
})
export class AccountModule {}
