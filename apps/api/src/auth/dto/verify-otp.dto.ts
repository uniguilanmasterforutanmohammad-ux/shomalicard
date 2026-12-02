import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  challengeId!: string;

  @ApiProperty({ example: '123456', description: 'The 6-digit code sent to the user.' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'کد باید دقیقاً ۶ رقم باشد.' })
  code!: string;

  @ApiPropertyOptional({ example: 'Chrome on macOS' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  deviceName?: string;
}
