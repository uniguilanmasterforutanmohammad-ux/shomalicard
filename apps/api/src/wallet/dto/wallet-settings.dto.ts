import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, Min } from 'class-validator';

export class UpdateWalletSettingsDto {
  @ApiProperty({ example: true, description: 'فعال بودن کیف پول' })
  @IsBoolean()
  enabled!: boolean;

  @ApiProperty({ example: 10000, minimum: 0, description: 'حداقل مبلغ واریز به کیف پول' })
  @IsInt()
  @Min(0)
  minTopupToman!: number;

  @ApiProperty({ example: 50000000, minimum: 0, description: 'حداکثر موجودی مجاز کیف پول' })
  @IsInt()
  @Min(0)
  maxBalanceToman!: number;
}
