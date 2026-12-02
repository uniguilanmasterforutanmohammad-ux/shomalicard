import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { AssignSubscriptionDto } from './dto/subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/subscriptions')
export class AdminSubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  @ApiOperation({ summary: 'List user accounts with their current subscription' })
  list() {
    return this.subscriptions.listAccounts();
  }

  @Post(':userId/subscription')
  @ApiOperation({ summary: 'Assign or replace an account subscription' })
  assign(@Param('userId') userId: string, @Body() dto: AssignSubscriptionDto) {
    return this.subscriptions.assign(userId, dto);
  }

  @Delete(':userId/subscription')
  @ApiOperation({ summary: 'Cancel an account subscription at period end' })
  cancel(@Param('userId') userId: string) {
    return this.subscriptions.cancel(userId);
  }
}
