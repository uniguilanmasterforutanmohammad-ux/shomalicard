import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { DirectoryService } from './directory.service';
import { DirectoryQueryDto } from './dto/directory-query.dto';

@ApiTags('directory')
@Public()
@Controller('directory')
export class DirectoryController {
  constructor(private readonly directory: DirectoryService) {}

  @Get('business-cards')
  @ApiOperation({ summary: 'List published business cards (public directory)' })
  businessCards(@Query() query: DirectoryQueryDto) {
    return this.directory.businessCards(query);
  }

  @Get('biolinks')
  @ApiOperation({ summary: 'List published biolinks (public directory)' })
  biolinks(@Query() query: DirectoryQueryDto) {
    return this.directory.biolinks(query);
  }

  @Get('filters')
  @ApiOperation({ summary: 'List active cities and categories for filters' })
  filters() {
    return this.directory.filters();
  }
}
