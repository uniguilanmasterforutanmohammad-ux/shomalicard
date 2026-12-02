import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

export const PURCHASABLE_INTERVALS = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'YEARLY'] as const;
export type PurchasableInterval = (typeof PURCHASABLE_INTERVALS)[number];

export class UpgradePlanDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  planId!: string;

  @ApiProperty({ enum: PURCHASABLE_INTERVALS, default: 'MONTHLY' })
  @IsIn(PURCHASABLE_INTERVALS)
  interval!: PurchasableInterval;
}
