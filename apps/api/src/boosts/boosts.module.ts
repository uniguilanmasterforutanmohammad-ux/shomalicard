import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminBoostsController } from './admin-boosts.controller';
import { BoostController } from './boost.controller';
import { BoostService } from './boost.service';

@Module({
  imports: [PrismaModule],
  controllers: [BoostController, AdminBoostsController],
  providers: [BoostService],
  exports: [BoostService],
})
export class BoostsModule {}
