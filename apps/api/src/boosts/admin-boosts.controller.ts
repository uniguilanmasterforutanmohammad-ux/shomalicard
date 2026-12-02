import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { BoostService } from './boost.service';
import { UpdateBoostSettingsDto } from './dto/update-boost-settings.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/boosts')
export class AdminBoostsController {
  constructor(private readonly boosts: BoostService) {}

  @Get()
  @ApiOperation({ summary: 'Read boost pricing and duration settings' })
  settings() {
    return this.boosts.settings();
  }

  @Put()
  @ApiOperation({ summary: 'Update boost pricing and duration settings' })
  update(@Body() dto: UpdateBoostSettingsDto) {
    return this.boosts.saveSettings(dto);
  }
}
