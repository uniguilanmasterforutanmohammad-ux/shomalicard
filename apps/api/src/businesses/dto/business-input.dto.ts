import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsHttpUrl, IsSafeLinkUrl } from '../../common/validation/safe-link-url';
import { LINK_TYPES } from '../link-types';

export class LinkInputDto {
  @ApiPropertyOptional({
    description: 'Canonical social link type, e.g. telegram or instagram.',
    enum: LINK_TYPES,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  @IsIn(LINK_TYPES as unknown as string[])
  type?: string | null;

  @ApiProperty({ example: 'اینستاگرام' })
  @IsString()
  @MaxLength(60)
  label!: string;

  @ApiProperty({ example: 'https://instagram.com/example' })
  @IsString()
  @MaxLength(500)
  @IsSafeLinkUrl({ message: 'لینک باید نشانی http/https معتبر باشد.' })
  url!: string;
}

export class BusinessCardInputDto {
  @ApiPropertyOptional({ example: 'قهوه تازه و فضای دنج' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  headline?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  about?: string | null;

  @ApiPropertyOptional({ example: '09123456789' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiPropertyOptional({
    type: [String],
    example: ['09123456789', '02122334455'],
    description: 'All verified phones to show on the business card (first one is primary).',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  phones?: string[] | null;

  @ApiPropertyOptional({ example: '09123456789' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsapp?: string | null;

  @ApiPropertyOptional({ example: 'https://example.com' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @IsHttpUrl({ message: 'وب‌سایت باید نشانی http/https معتبر باشد.' })
  website?: string | null;

  @ApiPropertyOptional({ example: 'hello@example.com' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  email?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @ApiPropertyOptional({ example: 'ملت' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  bankName?: string | null;

  @ApiPropertyOptional({ example: '6104331234567890' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  bankCardNumber?: string | null;

  @ApiPropertyOptional({ example: 'علی رضایی' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankCardHolder?: string | null;

  @ApiPropertyOptional({ example: 'IR062960000000100324200001' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  bankSheba?: string | null;

  @ApiPropertyOptional({ description: 'Show the bank card on the biolink.' })
  @IsOptional()
  @IsBoolean()
  bankCardInBioLink?: boolean;

  @ApiPropertyOptional({ description: 'Show the bank card on the business card.' })
  @IsOptional()
  @IsBoolean()
  bankCardInCard?: boolean;

  @ApiPropertyOptional({ type: [LinkInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LinkInputDto)
  socialLinks?: LinkInputDto[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class BioLinkInputDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string | null;

  @ApiPropertyOptional({ type: [LinkInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LinkInputDto)
  links?: LinkInputDto[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class BusinessProfileInputDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  headline?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  about?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  galleryEnabled?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  reviewsEnabled?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  ratingEnabled?: boolean;
}
