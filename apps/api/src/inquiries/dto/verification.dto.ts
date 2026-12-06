import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { VerificationType } from '@prisma/client';

export class StartVerificationDto {
  @IsEnum(VerificationType)
  type!: VerificationType;
}

export class SubmitVerificationStepDto {
  @IsObject()
  input!: Record<string, unknown>;
}

export class CheckoutVerificationDto {
  @IsOptional()
  @IsBoolean()
  useWallet?: boolean;
}

export class UpdateInquiryServiceDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceToman?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class VerificationConfigStepDto {
  @IsUUID()
  inquiryServiceId!: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdateVerificationConfigDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxRetries?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VerificationConfigStepDto)
  steps!: VerificationConfigStepDto[];
}
