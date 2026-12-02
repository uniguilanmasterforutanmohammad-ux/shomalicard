import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';

export class AssignSubscriptionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  planId!: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'TRIALING'], default: 'ACTIVE' })
  @IsOptional()
  @IsIn(['ACTIVE', 'TRIALING'])
  status?: 'ACTIVE' | 'TRIALING';

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  currentPeriodStart?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  currentPeriodEnd?: string;
}
