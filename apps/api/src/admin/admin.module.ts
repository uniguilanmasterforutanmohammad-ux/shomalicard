import { Module } from '@nestjs/common';
import { AdminCatalogController } from './admin-catalog.controller';
import { AdminPlansController } from './admin-plans.controller';
import { AdminSettingsController } from './admin-settings.controller';
import { AdminSubscriptionsController } from './admin-subscriptions.controller';
import { CatalogService } from './catalog.service';
import { PlansService } from './plans.service';
import { SettingsService } from './settings.service';
import { SubscriptionsService } from './subscriptions.service';

@Module({
  controllers: [
    AdminCatalogController,
    AdminPlansController,
    AdminSubscriptionsController,
    AdminSettingsController,
  ],
  providers: [CatalogService, PlansService, SubscriptionsService, SettingsService],
})
export class AdminModule {}
