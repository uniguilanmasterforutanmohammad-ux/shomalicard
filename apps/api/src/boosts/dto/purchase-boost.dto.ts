import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const BOOST_TYPES = ['LADDER', 'TOP_POSITION'] as const;
export type BoostTypeValue = (typeof BOOST_TYPES)[number];

export class PurchaseBoostDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  businessId!: string;

  @ApiProperty({ enum: BOOST_TYPES })
  @IsIn(BOOST_TYPES)
  type!: BoostTypeValue;

  @ApiPropertyOptional({ description: 'Only for TOP_POSITION; number of days.' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;

  @ApiPropertyOptional({ description: 'Set false to force the bank gateway instead of wallet.' })
  @IsOptional()
  @IsBoolean()
  useWallet?: boolean;
}
