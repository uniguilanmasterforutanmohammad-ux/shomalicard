import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AddPhoneDto {
  @ApiProperty({ example: '09123456789' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;

  @IsOptional()
  @IsBoolean()
  useWallet?: boolean;
}

export class AddBankCardDto {
  @ApiProperty({ example: '6104331234567890' })
  @IsString()
  @MinLength(16)
  @MaxLength(30)
  cardNumber!: string;

  @IsOptional()
  @IsBoolean()
  useWallet?: boolean;
}
