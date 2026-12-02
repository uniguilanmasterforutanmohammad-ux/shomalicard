import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { BusinessReviewService } from './business-review.service';
import { AdminBusinessQueryDto } from './dto/admin-business-query.dto';
import { ModerateBusinessDto } from './dto/moderate-business.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/businesses')
export class AdminBusinessesController {
  constructor(private readonly businesses: BusinessReviewService) {}

  @Get()
  @ApiOperation({ summary: 'List businesses for moderation' })
  list(@Query() query: AdminBusinessQueryDto) {
    return this.businesses.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Full business profile including card and biolink' })
  detail(@Param('id') id: string) {
    return this.businesses.detail(id);
  }

  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve and publish a business' })
  approve(@Param('id') id: string) {
    return this.businesses.approve(id);
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject a business with a review note' })
  reject(@Param('id') id: string, @Body() dto: ModerateBusinessDto) {
    return this.businesses.reject(id, dto.note);
  }

  @Post(':id/suspend')
  @ApiOperation({ summary: 'Suspend a published business' })
  suspend(@Param('id') id: string, @Body() dto: ModerateBusinessDto) {
    return this.businesses.suspend(id, dto.note);
  }
}
