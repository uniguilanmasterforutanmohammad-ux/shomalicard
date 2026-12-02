import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminBusinessesController } from './admin-businesses.controller';
import { AdminCatalogController } from './admin-catalog.controller';
import { AdminPlansController } from './admin-plans.controller';
import { AdminSettingsController } from './admin-settings.controller';
import { AdminSubscriptionsController } from './admin-subscriptions.controller';
import { AdminUsersController } from './admin-users.controller';
import { BusinessReviewService } from './business-review.service';
import { CatalogService } from './catalog.service';
import { PlansService } from './plans.service';
import { SettingsService } from './settings.service';
import { SubscriptionsService } from './subscriptions.service';
import { UsersService } from './users.service';

@Module({
  imports: [NotificationsModule],
  controllers: [
    AdminCatalogController,
    AdminPlansController,
    AdminSubscriptionsController,
    AdminSettingsController,
    AdminUsersController,
    AdminBusinessesController,
  ],
  providers: [
    CatalogService,
    PlansService,
    SubscriptionsService,
    SettingsService,
    UsersService,
    BusinessReviewService,
  ],
})
export class AdminModule {}
