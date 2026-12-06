import { Body, Controller, Get, Inject, Post, Query, forwardRef } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaymentsService } from '../payments/payments.service';
import { WalletTopupDto } from './dto/topup.dto';
import { WalletTransactionQueryDto } from './dto/wallet-query.dto';
import { WalletService } from './wallet.service';

@ApiTags('wallet')
@ApiBearerAuth()
@Controller('wallet')
export class WalletController {
  constructor(
    private readonly wallet: WalletService,
    @Inject(forwardRef(() => PaymentsService))
    private readonly payments: PaymentsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Current user wallet balance, settings and recent transactions' })
  overview(@CurrentUser('id') userId: string) {
    return this.wallet.overview(userId);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Current user wallet transaction history' })
  transactions(@CurrentUser('id') userId: string, @Query() query: WalletTransactionQueryDto) {
    return this.wallet.listTransactions(userId, query);
  }

  @Post('topup')
  @ApiOperation({ summary: 'Start a top-up payment for the current user wallet' })
  topup(@CurrentUser('id') userId: string, @Body() dto: WalletTopupDto) {
    return this.payments.checkoutWalletTopup(userId, dto.amountToman);
  }
}
