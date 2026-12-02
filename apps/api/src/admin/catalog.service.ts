import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { slugify, withSlugSuffix } from '../common/utils/slug';
import { randomToken } from '../common/utils/crypto.util';
import type {
  CreateCategoryDto,
  CreateCityDto,
  UpdateCategoryDto,
  UpdateCityDto,
} from './dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  listCities() {
    return this.prisma.city.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { businesses: true } } },
    });
  }

  async createCity(dto: CreateCityDto) {
    const slug = await this.uniqueCitySlug(dto.slug?.trim() || dto.name);
    return this.prisma.city.create({
      data: {
        slug,
        name: dto.name.trim(),
        province: dto.province?.trim() || null,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateCity(id: string, dto: UpdateCityDto) {
    const existing = await this.prisma.city.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'CITY_NOT_FOUND', message: 'شهر پیدا نشد.' });
    }

    return this.prisma.city.update({
      where: { id },
      data: {
        ...(dto.slug !== undefined
          ? { slug: await this.uniqueCitySlug(dto.slug.trim() || dto.name || existing.name, id) }
          : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.province !== undefined ? { province: dto.province?.trim() || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async removeCity(id: string) {
    const existing = await this.prisma.city.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      throw new NotFoundException({ code: 'CITY_NOT_FOUND', message: 'شهر پیدا نشد.' });
    }
    await this.prisma.city.delete({ where: { id } });
  }

  listCategories() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { businesses: true } } },
    });
  }

  async createCategory(dto: CreateCategoryDto) {
    const slug = await this.uniqueCategorySlug(dto.slug?.trim() || dto.name);
    return this.prisma.category.create({
      data: { slug, name: dto.name.trim(), isActive: dto.isActive ?? true },
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'دسته‌بندی پیدا نشد.',
      });
    }

    return this.prisma.category.update({
      where: { id },
      data: {
        ...(dto.slug !== undefined
          ? {
              slug: await this.uniqueCategorySlug(dto.slug.trim() || dto.name || existing.name, id),
            }
          : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async removeCategory(id: string) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'دسته‌بندی پیدا نشد.',
      });
    }
    await this.prisma.category.delete({ where: { id } });
  }

  private async uniqueCitySlug(preferred: string, excludeId?: string): Promise<string> {
    return this.uniqueSlug(
      preferred,
      async (slug) =>
        (await this.prisma.city.findUnique({ where: { slug }, select: { id: true } })) ?? null,
      excludeId,
    );
  }

  private async uniqueCategorySlug(preferred: string, excludeId?: string): Promise<string> {
    return this.uniqueSlug(
      preferred,
      async (slug) =>
        (await this.prisma.category.findUnique({ where: { slug }, select: { id: true } })) ?? null,
      excludeId,
    );
  }

  private async uniqueSlug(
    preferred: string,
    lookup: (slug: string) => Promise<{ id: string } | null>,
    excludeId?: string,
  ): Promise<string> {
    const base = slugify(preferred) || 'item';
    let candidate = base;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const existing = await lookup(candidate);
      if (!existing || existing.id === excludeId) return candidate;
      candidate = withSlugSuffix(base, randomToken(3).toLowerCase());
    }

    throw new ConflictException({
      code: 'SLUG_UNAVAILABLE',
      message: 'امکان ساخت نشانی یکتا وجود نداشت.',
    });
  }
}
