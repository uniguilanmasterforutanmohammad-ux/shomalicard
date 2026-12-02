import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BusinessesService } from './businesses.service';

function createService() {
  const prisma = {
    business: { findMany: vi.fn() },
  };
  const config = { get: vi.fn() };
  const entitlements = {};
  return {
    service: new BusinessesService(prisma as never, config as never, entitlements as never),
    prisma,
  };
}

describe('BusinessesService.publicSitemap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns published businesses ordered by publish date using publishedAt as updatedAt', async () => {
    const { service, prisma } = createService();
    prisma.business.findMany.mockResolvedValue([
      {
        slug: 'cafe-shomali',
        name: 'کافه شمالی',
        tagline: 'قهوه تازه',
        publishedAt: new Date('2026-01-02T03:04:05.000Z'),
        updatedAt: new Date('2026-02-01T00:00:00.000Z'),
        city: { slug: 'sari', name: 'ساری' },
        category: { slug: 'cafe', name: 'کافه' },
      },
      {
        slug: 'taekwondo-mohammad',
        name: 'باشگاه تکواندو محمد',
        tagline: null,
        publishedAt: null,
        updatedAt: new Date('2026-03-05T06:07:08.000Z'),
        city: null,
        category: null,
      },
    ]);

    const result = await service.publicSitemap();

    expect(prisma.business.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PUBLISHED' },
      }),
    );
    expect(result.total).toBe(2);
    expect(result.items[0]).toEqual({
      slug: 'cafe-shomali',
      name: 'کافه شمالی',
      tagline: 'قهوه تازه',
      city: { slug: 'sari', name: 'ساری' },
      category: { slug: 'cafe', name: 'کافه' },
      updatedAt: '2026-01-02T03:04:05.000Z',
    });
    expect(result.items[1].updatedAt).toBe('2026-03-05T06:07:08.000Z');
  });
});
