import { Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { PayPingSyncService } from './payping-sync.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/payping')
export class AdminPayPingController {
  constructor(private readonly sync: PayPingSyncService) {}

  @Get('status')
  @ApiOperation({ summary: 'PayPing configuration and per-plan product sync status' })
  status() {
    return this.sync.status();
  }

  @Post('sync')
  @ApiOperation({ summary: 'Create or update every plan interval and boost as a PayPing product' })
  syncAll() {
    return this.sync.syncAll();
  }

  @Post('sync/boosts')
  @ApiOperation({ summary: 'Create or update the boost products in PayPing' })
  syncBoosts() {
    return this.sync.syncBoosts();
  }

  @Delete('products')
  @ApiOperation({ summary: 'Delete every product in the PayPing account and reset local mappings' })
  wipeProducts() {
    return this.sync.wipeProducts();
  }

  @Post('sync/:planId')
  @ApiOperation({ summary: 'Create or update every interval of a single plan' })
  syncOne(@Param('planId') planId: string) {
    return this.sync.syncOne(planId);
  }
}
