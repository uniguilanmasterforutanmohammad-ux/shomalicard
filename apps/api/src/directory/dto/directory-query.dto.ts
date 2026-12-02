import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const DIRECTORY_SORTS = ['newest', 'alpha', 'rating', 'reviews'] as const;
export type DirectorySort = (typeof DIRECTORY_SORTS)[number];

export class DirectoryQueryDto {
  @ApiPropertyOptional({ description: 'Free-text search over business name and tagline.' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @ApiPropertyOptional({ description: 'City slug.', example: 'sari' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({ description: 'Category slug.', example: 'restaurant' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @ApiPropertyOptional({
    enum: DIRECTORY_SORTS,
    default: 'newest',
    description: 'newest | alpha | rating | reviews',
  })
  @IsOptional()
  @IsIn(DIRECTORY_SORTS)
  sort: DirectorySort = 'newest';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 20;
}
