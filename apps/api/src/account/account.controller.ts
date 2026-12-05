import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AccountService } from './account.service';
import { AddBankCardDto, AddPhoneDto } from './dto/asset-inquiry.dto';

@ApiTags('account')
@ApiBearerAuth()
@Controller('account/assets')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get()
  @ApiOperation({ summary: 'Verified phones, bank cards and identity summary' })
  overview(@CurrentUser('id') userId: string) {
    return this.account.overview(userId);
  }

  @Get('prices')
  @ApiOperation({ summary: 'Current inquiry prices for phone and bank card' })
  prices() {
    return this.account.prices();
  }

  @Post('phone')
  @ApiOperation({ summary: 'Start a paid Shahkar inquiry to add a verified phone' })
  addPhone(@CurrentUser('id') userId: string, @Body() dto: AddPhoneDto) {
    return this.account.checkoutPhone(userId, dto);
  }

  @Post('bank-card')
  @ApiOperation({ summary: 'Start a paid Zohal inquiry to add a verified bank card' })
  addBankCard(@CurrentUser('id') userId: string, @Body() dto: AddBankCardDto) {
    return this.account.checkoutBankCard(userId, dto);
  }

  @Get('inquiries/:id')
  @ApiOperation({ summary: 'Poll the status of an asset inquiry' })
  inquiry(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.account.getInquiry(userId, id);
  }
}
