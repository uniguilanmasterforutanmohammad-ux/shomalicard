import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';

export const PURCHASABLE_INTERVALS = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'YEARLY'] as const;
export type PurchasableInterval = (typeof PURCHASABLE_INTERVALS)[number];

export class UpgradePlanDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  planId!: string;

  @ApiProperty({ enum: PURCHASABLE_INTERVALS, default: 'MONTHLY' })
  @IsIn(PURCHASABLE_INTERVALS)
  interval!: PurchasableInterval;

  @ApiPropertyOptional({ description: 'Set false to force the bank gateway instead of wallet.' })
  @IsOptional()
  @IsBoolean()
  useWallet?: boolean;
}
