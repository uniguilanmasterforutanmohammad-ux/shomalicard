import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UpdateSettingDto } from './dto/setting.dto';
import { SettingsService } from './settings.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/settings')
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'List platform settings' })
  list() {
    return this.settings.list();
  }

  @Put(':key')
  @ApiOperation({ summary: 'Create or update a platform setting' })
  upsert(@Param('key') key: string, @Body() dto: UpdateSettingDto) {
    return this.settings.upsert(key, dto.value);
  }
}
