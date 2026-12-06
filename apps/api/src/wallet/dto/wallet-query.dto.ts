import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

const TRANSACTION_TYPES = ['TOPUP', 'PAYMENT', 'REFUND', 'ADJUSTMENT'] as const;

export class WalletTransactionQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({ enum: TRANSACTION_TYPES })
  @IsOptional()
  @IsIn(TRANSACTION_TYPES)
  type?: (typeof TRANSACTION_TYPES)[number];
}

export class AdminWalletAccountQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({ description: 'نام، ایمیل یا شماره موبایل' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

export class AdminWalletTransactionQueryDto extends WalletTransactionQueryDto {
  @ApiPropertyOptional({ description: 'شناسه کاربر' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: 'نام، ایمیل، شماره موبایل یا توضیح تراکنش' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}
