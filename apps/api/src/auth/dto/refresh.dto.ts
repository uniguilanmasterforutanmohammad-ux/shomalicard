import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiPropertyOptional({
    description:
      'Refresh token. Optional for browsers because it is also sent as an httpOnly cookie.',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
