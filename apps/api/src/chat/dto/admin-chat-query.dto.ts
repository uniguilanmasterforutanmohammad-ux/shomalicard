import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AdminChatQueryDto {
  @ApiPropertyOptional({ description: 'Search by user name, phone or email.' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;
}
