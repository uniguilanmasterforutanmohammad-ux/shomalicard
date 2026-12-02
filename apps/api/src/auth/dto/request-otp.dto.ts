import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({
    example: '09123456789',
    description: 'Iranian mobile number (09..., +989..., 00989...) or an email address.',
  })
  @IsString()
  @Length(3, 254)
  identifier!: string;
}
