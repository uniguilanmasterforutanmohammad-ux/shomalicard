import { ConflictException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReviewsService } from './reviews.service';

function createService() {
  const prisma = {
    business: { findFirst: vi.fn() },
    review: {
      findFirst: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  const entitlements = { assertFeature: vi.fn() };
  const notifications = { notify: vi.fn(), notifyAdmins: vi.fn() };
  return {
    service: new ReviewsService(prisma as never, entitlements as never, notifications as never),
    prisma,
    entitlements,
    notifications,
  };
}

describe('ReviewsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a pending review for a published business', async () => {
    const { service, prisma } = createService();
    prisma.business.findFirst.mockResolvedValue({
      id: 'business-1',
      profile: { reviewsEnabled: true },
    });
    prisma.review.findFirst.mockResolvedValue(null);
    prisma.review.create.mockResolvedValue({ id: 'review-1', status: 'PENDING' });

    const result = await service.submit('user-1', 'cafe', {
      rating: 5,
      comment: 'Great',
      authorName: 'Guest',
    });

    expect(result.status).toBe('PENDING');
    expect(prisma.review.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          businessId: 'business-1',
          authorId: 'user-1',
          rating: 5,
          status: 'PENDING',
        }),
      }),
    );
  });

  it('rejects reviews when the business has disabled them', async () => {
    const { service, prisma } = createService();
    prisma.business.findFirst.mockResolvedValue({
      id: 'business-1',
      profile: { reviewsEnabled: false },
    });

    await expect(service.submit('user-1', 'cafe', { rating: 4 })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('prevents duplicate pending or published reviews from the same user', async () => {
    const { service, prisma } = createService();
    prisma.business.findFirst.mockResolvedValue({
      id: 'business-1',
      profile: { reviewsEnabled: true },
    });
    prisma.review.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(service.submit('user-1', 'cafe', { rating: 4 })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('moderates an existing review', async () => {
    const { service, prisma } = createService();
    prisma.review.findUnique.mockResolvedValue({
      id: 'review-1',
      authorId: null,
      business: { name: 'Cafe', slug: 'cafe' },
    });
    prisma.review.update.mockResolvedValue({ id: 'review-1', status: 'PUBLISHED' });

    const result = await service.moderate('review-1', 'PUBLISHED');

    expect(result.status).toBe('PUBLISHED');
    expect(prisma.review.update).toHaveBeenCalledWith({
      where: { id: 'review-1' },
      data: { status: 'PUBLISHED' },
      select: { id: true, status: true, updatedAt: true },
    });
  });
});
