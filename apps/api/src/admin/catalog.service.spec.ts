import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogService } from './catalog.service';

function createService() {
  const prisma = {
    city: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    category: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
  return { service: new CatalogService(prisma as never), prisma };
}

describe('CatalogService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a city with a generated Persian slug', async () => {
    const { service, prisma } = createService();
    prisma.city.findUnique.mockResolvedValue(null);
    prisma.city.create.mockResolvedValue({ id: 'city-1' });

    await service.createCity({ name: 'شهر تست', province: 'مازندران' });

    expect(prisma.city.create).toHaveBeenCalledWith({
      data: {
        slug: 'شهر-تست',
        name: 'شهر تست',
        province: 'مازندران',
        isActive: true,
      },
    });
  });

  it('adds a suffix when the city slug already exists', async () => {
    const { service, prisma } = createService();
    prisma.city.findUnique.mockResolvedValueOnce({ id: 'existing' }).mockResolvedValueOnce(null);
    prisma.city.create.mockResolvedValue({ id: 'city-1' });

    await service.createCity({ name: 'ساری' });

    const call = prisma.city.create.mock.calls[0][0] as { data: { slug: string } };
    expect(call.data.slug).toMatch(/^ساری-.+$/);
  });

  it('rejects updates for missing cities', async () => {
    const { service, prisma } = createService();
    prisma.city.findUnique.mockResolvedValue(null);

    await expect(service.updateCity('missing', { name: 'تست' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates categories with active status by default', async () => {
    const { service, prisma } = createService();
    prisma.category.findUnique.mockResolvedValue(null);
    prisma.category.create.mockResolvedValue({ id: 'category-1' });

    await service.createCategory({ name: 'کافه' });

    expect(prisma.category.create).toHaveBeenCalledWith({
      data: { slug: 'کافه', name: 'کافه', isActive: true },
    });
  });
});
