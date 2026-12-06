import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { PURCHASABLE_INTERVALS, type PurchasableInterval } from './upgrade-plan.dto';

export class RenewPlanDto {
  @ApiProperty({ enum: PURCHASABLE_INTERVALS, default: 'MONTHLY' })
  @IsIn(PURCHASABLE_INTERVALS)
  interval!: PurchasableInterval;

  @ApiPropertyOptional({ description: 'Set false to force the bank gateway instead of wallet.' })
  @IsOptional()
  @IsBoolean()
  useWallet?: boolean;
}
