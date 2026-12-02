import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { PURCHASABLE_INTERVALS, type PurchasableInterval } from './upgrade-plan.dto';

export class RenewPlanDto {
  @ApiProperty({ enum: PURCHASABLE_INTERVALS, default: 'MONTHLY' })
  @IsIn(PURCHASABLE_INTERVALS)
  interval!: PurchasableInterval;
}
