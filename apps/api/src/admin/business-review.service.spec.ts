import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BusinessReviewService } from './business-review.service';

function createService() {
  const prisma = {
    business: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue({
        id: 'business-1',
        name: 'کافه',
        slug: 'cafe',
        ownerId: 'user-1',
        publishedAt: null,
      }),
      update: vi.fn().mockResolvedValue({ id: 'business-1', status: 'PUBLISHED' }),
    },
  };
  const storage = { publicUrlFor: vi.fn().mockReturnValue(null) };
  const notifications = { notify: vi.fn(), notifyAdmins: vi.fn() };
  return {
    service: new BusinessReviewService(prisma as never, storage as never, notifications as never),
    prisma,
    notifications,
  };
}

describe('BusinessReviewService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('publishes an approved business and clears the review note', async () => {
    const { service, prisma } = createService();

    await service.approve('business-1');

    expect(prisma.business.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'business-1' },
        data: expect.objectContaining({
          status: 'PUBLISHED',
          reviewNote: null,
          reviewedAt: expect.any(Date),
          publishedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('requires a note when rejecting a business', async () => {
    const { service } = createService();

    await expect(service.reject('business-1', '  ')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stores the rejection note for the owner', async () => {
    const { service, prisma } = createService();

    await service.reject('business-1', 'تصاویر واضح نیست');

    expect(prisma.business.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'REJECTED',
          reviewNote: 'تصاویر واضح نیست',
        }),
      }),
    );
  });

  it('suspends a published business', async () => {
    const { service, prisma } = createService();

    await service.suspend('business-1', 'محتوای نامناسب');

    expect(prisma.business.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'SUSPENDED', reviewNote: 'محتوای نامناسب' }),
      }),
    );
  });

  it('rejects an unknown business', async () => {
    const { service, prisma } = createService();
    prisma.business.findUnique.mockResolvedValue(null);

    await expect(service.approve('missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});
