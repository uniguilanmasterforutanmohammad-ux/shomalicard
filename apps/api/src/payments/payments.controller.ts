import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { RenewPlanDto } from '../billing/dto/renew-plan.dto';
import { UpgradePlanDto } from '../billing/dto/upgrade-plan.dto';
import { PurchaseBoostDto } from '../boosts/dto/purchase-boost.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('checkout/upgrade')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Start a PayPing checkout to upgrade the plan' })
  checkoutUpgrade(@CurrentUser('id') userId: string, @Body() dto: UpgradePlanDto) {
    return this.payments.checkoutPlanUpgrade(userId, dto);
  }

  @Post('checkout/renew')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Start a PayPing checkout to renew the subscription' })
  checkoutRenew(@CurrentUser('id') userId: string, @Body() dto: RenewPlanDto) {
    return this.payments.checkoutPlanRenew(userId, dto);
  }

  @Post('checkout/boost')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Start a PayPing checkout to purchase a boost' })
  checkoutBoost(@CurrentUser('id') userId: string, @Body() dto: PurchaseBoostDto) {
    return this.payments.checkoutBoost(userId, dto);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Status of one of the current user payments' })
  status(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.payments.status(userId, id);
  }

  @Post('fake/:id/confirm')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm a fake local payment (non-production only)' })
  confirmFake(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.payments.confirmFakePayment(userId, id);
  }

  @Post('fake/:id/cancel')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel a fake local payment (non-production only)' })
  cancelFake(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.payments.cancelFakePayment(userId, id);
  }

  @Public()
  @Post('payping/callback')
  @ApiOperation({ summary: 'PayPing return-URL callback (form-urlencoded)' })
  async callback(@Body() body: Record<string, unknown>, @Res() response: Response): Promise<void> {
    const result = await this.payments.handleCallback(body);
    response.redirect(302, result.redirectUrl);
  }

  @Public()
  @Get('payping/callback')
  @ApiOperation({ summary: 'Fallback when the callback is opened without payment data' })
  fallback(@Res() response: Response): void {
    response.redirect(302, this.payments.fallbackUrl());
  }
}
