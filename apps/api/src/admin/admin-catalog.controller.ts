import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { CatalogService } from './catalog.service';
import {
  CreateCategoryDto,
  CreateCityDto,
  UpdateCategoryDto,
  UpdateCityDto,
} from './dto/catalog.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminCatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('cities')
  @ApiOperation({ summary: 'List all cities' })
  cities() {
    return this.catalog.listCities();
  }

  @Post('cities')
  @ApiOperation({ summary: 'Create a city' })
  createCity(@Body() dto: CreateCityDto) {
    return this.catalog.createCity(dto);
  }

  @Patch('cities/:id')
  @ApiOperation({ summary: 'Update a city' })
  updateCity(@Param('id') id: string, @Body() dto: UpdateCityDto) {
    return this.catalog.updateCity(id, dto);
  }

  @Delete('cities/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a city' })
  async removeCity(@Param('id') id: string): Promise<void> {
    await this.catalog.removeCity(id);
  }

  @Get('categories')
  @ApiOperation({ summary: 'List all categories' })
  categories() {
    return this.catalog.listCategories();
  }

  @Post('categories')
  @ApiOperation({ summary: 'Create a category' })
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.catalog.createCategory(dto);
  }

  @Patch('categories/:id')
  @ApiOperation({ summary: 'Update a category' })
  updateCategory(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.catalog.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a category' })
  async removeCategory(@Param('id') id: string): Promise<void> {
    await this.catalog.removeCategory(id);
  }
}
