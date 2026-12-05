import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InteractionsService } from './interactions.service';

@ApiTags('interactions')
@ApiBearerAuth()
@Controller('interactions')
export class InteractionsController {
  constructor(private readonly interactions: InteractionsService) {}

  @Get()
  @ApiOperation({ summary: 'Like/save state for a set of businesses' })
  statuses(@CurrentUser('id') userId: string, @Query('ids') ids?: string) {
    return this.interactions.statuses(
      userId,
      (ids ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    );
  }

  @Post(':businessId/like')
  @ApiOperation({ summary: 'Toggle a like on a published business' })
  like(@CurrentUser('id') userId: string, @Param('businessId') businessId: string) {
    return this.interactions.toggleLike(userId, businessId);
  }

  @Post(':businessId/save')
  @ApiOperation({ summary: 'Toggle saving a published business' })
  save(@CurrentUser('id') userId: string, @Param('businessId') businessId: string) {
    return this.interactions.toggleSave(userId, businessId);
  }
}
