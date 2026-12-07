import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { VerificationType } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { UpdateInquiryServiceDto, UpdateVerificationConfigDto } from './dto/verification.dto';
import { VerificationService } from './verification.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/inquiries')
export class AdminInquiriesController {
  constructor(private readonly verifications: VerificationService) {}

  @Get('services')
  @ApiOperation({ summary: 'List all inquiry services' })
  listServices() {
    return this.verifications.adminListServices();
  }

  @Patch('services/:id')
  @ApiOperation({ summary: 'Update an inquiry service price or status' })
  updateService(@Param('id') id: string, @Body() dto: UpdateInquiryServiceDto) {
    return this.verifications.adminUpdateService(id, dto);
  }

  @Post('sync')
  @ApiOperation({ summary: 'Sync priced inquiries to PayPing products' })
  sync() {
    return this.verifications.syncPayPing();
  }

  @Get('configs')
  @ApiOperation({ summary: 'List verification tick configurations' })
  listConfigs() {
    return this.verifications.adminGetConfigs();
  }

  @Get('results')
  @ApiOperation({
    summary: 'List stored inquiry logs, optionally filtered by the user phone/email',
  })
  listResults(@Query('search') search?: string) {
    return this.verifications.adminListResults(search);
  }

  @Put('configs/:type')
  @ApiOperation({ summary: 'Replace the ordered steps of a tick configuration' })
  updateConfig(@Param('type') type: VerificationType, @Body() dto: UpdateVerificationConfigDto) {
    return this.verifications.adminUpdateConfig(type, dto);
  }
}
