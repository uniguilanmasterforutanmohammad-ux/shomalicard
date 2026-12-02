import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { BoostService } from './boost.service';

@ApiTags('boosts')
@ApiBearerAuth()
@Controller('boosts')
export class BoostController {
  constructor(private readonly boosts: BoostService) {}

  @Get('options/:businessId')
  @ApiOperation({ summary: 'Boost prices and active boosts for an owned business' })
  options(@CurrentUser('id') userId: string, @Param('businessId') businessId: string) {
    return this.boosts.options(userId, businessId);
  }

  @Get('mine')
  @ApiOperation({ summary: 'Active boosts for every business owned by the user' })
  mine(@CurrentUser('id') userId: string) {
    return this.boosts.activeForUser(userId);
  }
}
