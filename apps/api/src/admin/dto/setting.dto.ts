import { ApiProperty } from '@nestjs/swagger';
import { IsDefined } from 'class-validator';

export class UpdateSettingDto {
  @ApiProperty({
    description: 'JSON value for the setting. Use an empty string to clear a plan reference.',
  })
  @IsDefined()
  value!: unknown;
}
