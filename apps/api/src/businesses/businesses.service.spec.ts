import { ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BusinessesService } from './businesses.service';

function createService() {
  const prisma = {
    business: { findMany: vi.fn() },
  };
  const config = { get: vi.fn() };
  const entitlements = {};
  return {
    service: new BusinessesService(
      prisma as never,
      config as never,
      entitlements as never,
      { notify: vi.fn(), notifyAdmins: vi.fn() } as never,
    ),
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

describe('BusinessesService.publish', () => {
  function createPublishService(status = 'DRAFT') {
    const business = {
      id: 'business-1',
      slug: 'cafe',
      name: 'کافه',
      tagline: null,
      description: null,
      status,
      publishedAt: null,
      reviewNote: null,
      reviewedAt: null,
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-01T00:00:00Z'),
      city: null,
      category: null,
      card: null,
      bioLink: null,
      profile: null,
      media: [],
      reviews: [],
    };
    const prisma = {
      business: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'business-1',
          name: 'کافه',
          slug: 'cafe',
          status,
          publishedAt: null,
        }),
        count: vi.fn().mockResolvedValue(0),
        update: vi.fn().mockResolvedValue({ ...business, status: 'PENDING_REVIEW' }),
      },
    };
    const config = { get: vi.fn() };
    const entitlements = {
      maxBusinessesForUser: vi.fn().mockResolvedValue(null),
      forBusiness: vi.fn().mockResolvedValue({ allowedLinkTypes: null }),
    };
    return {
      service: new BusinessesService(
        prisma as never,
        config as never,
        entitlements as never,
        { notify: vi.fn(), notifyAdmins: vi.fn() } as never,
      ),
      prisma,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends a draft to admin review instead of publishing it directly', async () => {
    const { service, prisma } = createPublishService();

    const result = await service.publish('user-1', 'business-1');

    expect(prisma.business.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'business-1' },
        data: { status: 'PENDING_REVIEW', reviewNote: null },
      }),
    );
    expect(result.status).toBe('PENDING_REVIEW');
  });

  it('refuses to submit a suspended business', async () => {
    const { service } = createPublishService('SUSPENDED');

    await expect(service.publish('user-1', 'business-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('does not let owners unpublish a suspended business', async () => {
    const { service } = createPublishService('SUSPENDED');

    await expect(service.unpublish('user-1', 'business-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('BusinessesService.update', () => {
  function createUpdateService(status: string) {
    const business = {
      id: 'business-1',
      slug: 'cafe',
      name: 'کافه',
      tagline: null,
      description: null,
      status: status === 'PUBLISHED' || status === 'REJECTED' ? 'PENDING_REVIEW' : status,
      publishedAt: null,
      reviewNote: null,
      reviewedAt: null,
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-01T00:00:00Z'),
      city: null,
      category: null,
      card: null,
      bioLink: null,
      profile: null,
      media: [],
      reviews: [],
    };
    const prisma = {
      business: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'business-1',
          name: 'کافه',
          slug: 'cafe',
          status,
          publishedAt: null,
        }),
        update: vi.fn().mockResolvedValue(business),
      },
    };
    const config = { get: vi.fn() };
    const entitlements = {
      forBusiness: vi.fn().mockResolvedValue({ allowedLinkTypes: null }),
    };
    const notifications = { notify: vi.fn(), notifyAdmins: vi.fn() };
    return {
      service: new BusinessesService(
        prisma as never,
        config as never,
        entitlements as never,
        notifications as never,
      ),
      prisma,
      notifications,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends an edited published business back to admin review', async () => {
    const { service, prisma, notifications } = createUpdateService('PUBLISHED');

    const result = await service.update('user-1', 'business-1', { tagline: 'قهوه تازه' });

    expect(prisma.business.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'business-1' },
        data: expect.objectContaining({
          status: 'PENDING_REVIEW',
          reviewNote: null,
          reviewedAt: null,
        }),
      }),
    );
    expect(notifications.notifyAdmins).toHaveBeenCalled();
    expect(result.status).toBe('PENDING_REVIEW');
  });

  it('keeps a draft as draft when editing', async () => {
    const { service, prisma } = createUpdateService('DRAFT');

    await service.update('user-1', 'business-1', { tagline: 'قهوه تازه' });

    const data = prisma.business.update.mock.calls[0][0].data;
    expect(data.status).toBeUndefined();
  });
});
