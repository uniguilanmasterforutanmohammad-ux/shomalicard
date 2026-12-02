import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../analytics/analytics.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { PublicBusinessesController } from './public-businesses.controller';

@Module({
  imports: [AnalyticsModule, NotificationsModule],
  controllers: [BusinessesController, PublicBusinessesController, MediaController],
  providers: [BusinessesService, MediaService],
  exports: [BusinessesService],
})
export class BusinessesModule {}
