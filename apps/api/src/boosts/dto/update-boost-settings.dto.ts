import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min, ValidateNested } from 'class-validator';

class LadderSettingsDto {
  @ApiProperty({ example: 49000 })
  @IsInt()
  @Min(0)
  priceToman!: number;

  @ApiProperty({ example: 7 })
  @IsInt()
  @Min(1)
  durationDays!: number;
}

class TopSettingsDto {
  @ApiProperty({ example: 29000 })
  @IsInt()
  @Min(0)
  pricePerDayToman!: number;

  @ApiProperty({ example: 30 })
  @IsInt()
  @Min(1)
  maxDays!: number;
}

export class UpdateBoostSettingsDto {
  @ApiProperty({ type: LadderSettingsDto })
  @ValidateNested()
  @Type(() => LadderSettingsDto)
  ladder!: LadderSettingsDto;

  @ApiProperty({ type: TopSettingsDto })
  @ValidateNested()
  @Type(() => TopSettingsDto)
  top!: TopSettingsDto;
}
