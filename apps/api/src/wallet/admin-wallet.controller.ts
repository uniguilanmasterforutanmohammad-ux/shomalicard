import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminWalletAccountQueryDto, AdminWalletTransactionQueryDto } from './dto/wallet-query.dto';
import { UpdateWalletSettingsDto } from './dto/wallet-settings.dto';
import { WalletService } from './wallet.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/wallet')
export class AdminWalletController {
  constructor(private readonly wallet: WalletService) {}

  @Get('settings')
  @ApiOperation({ summary: 'Read wallet limits and availability' })
  settings() {
    return this.wallet.settings();
  }

  @Put('settings')
  @ApiOperation({ summary: 'Update wallet limits and availability' })
  updateSettings(@Body() dto: UpdateWalletSettingsDto) {
    return this.wallet.saveSettings(dto);
  }

  @Get('accounts')
  @ApiOperation({ summary: 'List user wallets with balances' })
  accounts(@Query() query: AdminWalletAccountQueryDto) {
    return this.wallet.adminAccounts(query);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Wallet transaction ledger across all users' })
  transactions(@Query() query: AdminWalletTransactionQueryDto) {
    return this.wallet.adminTransactions(query);
  }
}
