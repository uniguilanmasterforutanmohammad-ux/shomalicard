import { Module, forwardRef } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { BillingModule } from '../billing/billing.module';
import { BoostsModule } from '../boosts/boosts.module';
import { InquiriesModule } from '../inquiries/inquiries.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PayPingModule } from '../payping/payping.module';
import { WalletModule } from '../wallet/wallet.module';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [
    BillingModule,
    BoostsModule,
    InvoicesModule,
    NotificationsModule,
    PayPingModule,
    forwardRef(() => WalletModule),
    forwardRef(() => InquiriesModule),
    forwardRef(() => AccountModule),
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
