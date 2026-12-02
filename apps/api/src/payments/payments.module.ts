import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { BoostsModule } from '../boosts/boosts.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { PayPingModule } from '../payping/payping.module';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [BillingModule, BoostsModule, InvoicesModule, PayPingModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
