import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from '../analytics/analytics.service';
import { RecordViewDto } from '../analytics/dto/record-view.dto';
import { Public } from '../common/decorators/public.decorator';
import { BusinessesService } from './businesses.service';

@ApiTags('businesses')
@Controller('public/businesses')
export class PublicBusinessesController {
  constructor(
    private readonly businesses: BusinessesService,
    private readonly analytics: AnalyticsService,
  ) {}

  @Get('sitemap')
  @Public()
  @ApiOperation({ summary: 'List published businesses for sitemaps and feeds' })
  sitemap() {
    return this.businesses.publicSitemap();
  }

  @Get(':slug')
  @Public()
  @ApiOperation({ summary: 'Get a published business by slug' })
  bySlug(@Param('slug') slug: string) {
    return this.businesses.publicBySlug(slug);
  }

  @Post(':slug/view')
  @Public()
  @ApiOperation({ summary: 'Record a public view for a business surface' })
  view(@Param('slug') slug: string, @Body() dto: RecordViewDto) {
    return this.analytics.recordView(slug, dto.metric);
  }
}
