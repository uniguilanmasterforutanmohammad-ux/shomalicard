import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({
    example: '09123456789',
    description: 'Iranian mobile number (09..., +989..., 00989...) or an email address.',
  })
  @IsString()
  @Length(3, 254)
  identifier!: string;

  @ApiPropertyOptional({
    enum: ['auto', 'bale', 'sms'],
    default: 'auto',
    description:
      'Delivery preference for phone identifiers. `auto` tries Bale first, then falls back to SMS.',
  })
  @IsOptional()
  @IsIn(['auto', 'bale', 'sms'])
  via?: 'auto' | 'bale' | 'sms';
}
