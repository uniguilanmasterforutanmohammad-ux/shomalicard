import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class InvoiceQueryDto {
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

  @ApiPropertyOptional({ enum: ['ISSUED', 'VOID'] })
  @IsOptional()
  @IsIn(['ISSUED', 'VOID'])
  status?: 'ISSUED' | 'VOID';

  @ApiPropertyOptional({ enum: ['PLAN_UPGRADE', 'PLAN_RENEW', 'BOOST'] })
  @IsOptional()
  @IsIn(['PLAN_UPGRADE', 'PLAN_RENEW', 'BOOST'])
  purpose?: 'PLAN_UPGRADE' | 'PLAN_RENEW' | 'BOOST';

  @ApiPropertyOptional({ description: 'شماره فاکتور، نام یا تماس خریدار' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}
