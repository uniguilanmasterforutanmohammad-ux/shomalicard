import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeatureKey, PlanInterval } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { LINK_TYPES } from '../../businesses/link-types';

export class PlanFeatureInputDto {
  @ApiProperty({ enum: FeatureKey })
  @IsEnum(FeatureKey)
  feature!: FeatureKey;

  @ApiProperty({ default: true })
  @IsBoolean()
  enabled!: boolean;
}

export class PlanLimitInputDto {
  @ApiProperty({ enum: FeatureKey })
  @IsEnum(FeatureKey)
  feature!: FeatureKey;

  @ApiPropertyOptional({ description: 'null means unlimited.', nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  limit?: number | null;
}

export class CreatePlanDto {
  @ApiProperty({ example: 'monthly' })
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(/^[a-z0-9-]+$/, {
    message: 'کد باید فقط شامل حروف کوچک انگلیسی، رقم یا خط تیره باشد.',
  })
  code!: string;

  @ApiProperty({ example: 'ماهانه' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiProperty({ enum: PlanInterval })
  @IsEnum(PlanInterval)
  interval!: PlanInterval;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceToman?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [PlanFeatureInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanFeatureInputDto)
  features?: PlanFeatureInputDto[];

  @ApiPropertyOptional({ type: [PlanLimitInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanLimitInputDto)
  limits?: PlanLimitInputDto[];

  @ApiPropertyOptional({
    description: 'Allowed social link types. Empty array means all types are allowed.',
    enum: LINK_TYPES,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @IsIn(LINK_TYPES as unknown as string[], { each: true })
  allowedLinkTypes?: string[];

  @ApiPropertyOptional({
    description:
      'Per-link rules: { [linkType]: { register, display } }. Overrides allowedLinkTypes.',
  })
  @IsOptional()
  @IsObject()
  linkRules?: Record<string, { register: boolean; display: boolean }>;

  @ApiPropertyOptional({ description: 'Base monthly price used to derive interval prices.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  monthlyPriceToman?: number;

  @ApiPropertyOptional({ description: 'Quarterly discount percentage (0-90).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(90)
  quarterlyDiscount?: number;

  @ApiPropertyOptional({ description: 'Semi-annual discount percentage (0-90).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(90)
  semiAnnualDiscount?: number;

  @ApiPropertyOptional({ description: 'Yearly discount percentage (0-90).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(90)
  yearlyDiscount?: number;

  @ApiPropertyOptional({ description: 'Pay-per-use markup percentage (0-500).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500)
  payPerUseMarkup?: number;
}

export class UpdatePlanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(/^[a-z0-9-]+$/, {
    message: 'کد باید فقط شامل حروف کوچک انگلیسی، رقم یا خط تیره باشد.',
  })
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ enum: PlanInterval })
  @IsOptional()
  @IsEnum(PlanInterval)
  interval?: PlanInterval;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceToman?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [PlanFeatureInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanFeatureInputDto)
  features?: PlanFeatureInputDto[];

  @ApiPropertyOptional({ type: [PlanLimitInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanLimitInputDto)
  limits?: PlanLimitInputDto[];

  @ApiPropertyOptional({
    description: 'Allowed social link types. Empty array means all types are allowed.',
    enum: LINK_TYPES,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @IsIn(LINK_TYPES as unknown as string[], { each: true })
  allowedLinkTypes?: string[];

  @ApiPropertyOptional({
    description:
      'Per-link rules: { [linkType]: { register, display } }. Overrides allowedLinkTypes.',
  })
  @IsOptional()
  @IsObject()
  linkRules?: Record<string, { register: boolean; display: boolean }>;

  @ApiPropertyOptional({ description: 'Base monthly price used to derive interval prices.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  monthlyPriceToman?: number;

  @ApiPropertyOptional({ description: 'Quarterly discount percentage (0-90).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(90)
  quarterlyDiscount?: number;

  @ApiPropertyOptional({ description: 'Semi-annual discount percentage (0-90).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(90)
  semiAnnualDiscount?: number;

  @ApiPropertyOptional({ description: 'Yearly discount percentage (0-90).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(90)
  yearlyDiscount?: number;

  @ApiPropertyOptional({ description: 'Pay-per-use markup percentage (0-500).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500)
  payPerUseMarkup?: number;
}
