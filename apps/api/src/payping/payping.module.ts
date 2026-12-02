import { Module } from '@nestjs/common';
import { AdminPayPingController } from './admin-payping.controller';
import { PayPingClient } from './payping.client';
import { PayPingSyncService } from './payping-sync.service';

@Module({
  controllers: [AdminPayPingController],
  providers: [PayPingClient, PayPingSyncService],
  exports: [PayPingClient, PayPingSyncService],
})
export class PayPingModule {}
