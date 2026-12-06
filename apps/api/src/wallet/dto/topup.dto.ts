import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class WalletTopupDto {
  @ApiProperty({ example: 200000, minimum: 1, description: 'مبلغ شارژ به تومان' })
  @IsInt()
  @Min(1)
  amountToman!: number;
}
