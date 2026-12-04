import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateBackupDto {
  @ApiPropertyOptional({ default: true, description: 'کپی آرشیو روی هارد سرور' })
  @IsOptional()
  @IsBoolean()
  copyToDrive?: boolean;
}

export class RestoreBackupDto {
  @ApiPropertyOptional({ enum: ['local', 'drive'], default: 'local' })
  @IsOptional()
  @IsIn(['local', 'drive'])
  source?: 'local' | 'drive';

  @ApiPropertyOptional({ description: 'برای تأیید عبارت RESTORE را وارد کنید' })
  @IsString()
  confirmation!: string;
}

export class BackupSettingsDto {
  @ApiPropertyOptional({ description: 'فعال‌بودن بکاپ خودکار' })
  @IsBoolean()
  enabled!: boolean;

  @ApiPropertyOptional({ minimum: 0, maximum: 23, description: 'ساعت اجرای روزانه' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(23)
  hour!: number;
}
