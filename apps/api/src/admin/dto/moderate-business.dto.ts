import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ModerateBusinessDto {
  @ApiPropertyOptional({ description: 'یادداشت بررسی که برای مالک نمایش داده می‌شود' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  note?: string;
}
