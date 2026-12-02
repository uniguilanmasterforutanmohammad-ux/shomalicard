import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import {
  BioLinkInputDto,
  BusinessCardInputDto,
  BusinessProfileInputDto,
} from './business-input.dto';

export class CreateBusinessDto {
  @ApiProperty({ example: 'کافه شمالی' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ description: 'Custom slug. Generated from the name when omitted.' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  tagline?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string | null;

  @ApiPropertyOptional({ example: 'sari' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  citySlug?: string | null;

  @ApiPropertyOptional({ example: 'restaurant' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  categorySlug?: string | null;

  @ApiPropertyOptional({ type: BusinessCardInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BusinessCardInputDto)
  card?: BusinessCardInputDto;

  @ApiPropertyOptional({ type: BioLinkInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BioLinkInputDto)
  bioLink?: BioLinkInputDto;

  @ApiPropertyOptional({ type: BusinessProfileInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BusinessProfileInputDto)
  profile?: BusinessProfileInputDto;
}
