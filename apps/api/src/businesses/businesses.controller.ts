import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { BusinessesService } from './businesses.service';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';

@ApiTags('businesses')
@ApiBearerAuth()
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @Get('mine')
  @ApiOperation({ summary: 'List businesses owned by the authenticated user' })
  listMine(@CurrentUser('id') userId: string) {
    return this.businesses.listMine(userId);
  }

  @Get('link-policy')
  @ApiOperation({ summary: 'Allowed social link types for a new business' })
  linkPolicy() {
    return this.businesses.linkPolicy();
  }

  @Post()
  @ApiOperation({ summary: 'Create a business with card, biolink, and profile surfaces' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreateBusinessDto) {
    return this.businesses.create(userId, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an owned business with all surfaces' })
  getMine(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.businesses.getMine(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a business and its surfaces' })
  update(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businesses.update(userId, id, dto);
  }

  @Post(':id/publish')
  @ApiOperation({ summary: 'Publish a business to the public directories' })
  publish(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.businesses.publish(userId, id);
  }

  @Post(':id/unpublish')
  @ApiOperation({ summary: 'Move a business back to draft' })
  unpublish(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.businesses.unpublish(userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an owned business' })
  async remove(@CurrentUser('id') userId: string, @Param('id') id: string): Promise<void> {
    await this.businesses.remove(userId, id);
  }
}
