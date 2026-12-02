import { BadRequestException } from '@nestjs/common';
import { MediaKind } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaService } from './media.service';

function createService() {
  const prisma = {
    media: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      delete: vi.fn(),
    },
  };
  const storage = {
    presignPut: vi.fn(),
    head: vi.fn(),
    delete: vi.fn(),
  };
  const businesses = { assertOwned: vi.fn() };
  const entitlements = {
    assertFeature: vi.fn(),
    limitFor: vi.fn().mockResolvedValue(undefined),
  };

  return {
    service: new MediaService(
      prisma as never,
      storage as never,
      businesses as never,
      entitlements as never,
    ),
    prisma,
    storage,
    businesses,
    entitlements,
  };
}

describe('MediaService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('scopes presigned keys to the business and kind', async () => {
    const { service, prisma, storage, businesses } = createService();
    prisma.media.count.mockResolvedValue(0);
    storage.presignPut.mockResolvedValue({
      uploadUrl: 'https://example.test/upload',
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      expiresInSeconds: 600,
    });

    const result = await service.presign('user-1', 'business-1', {
      kind: MediaKind.GALLERY,
      mimeType: 'image/png',
      sizeBytes: 128,
    });

    expect(businesses.assertOwned).toHaveBeenCalledWith('user-1', 'business-1');
    expect(result.objectKey).toMatch(/^businesses\/business-1\/gallery\/.+\.png$/);
    expect(storage.presignPut).toHaveBeenCalledWith(result.objectKey, 'image/png');
  });

  it('rejects gallery uploads beyond the limit', async () => {
    const { service, prisma } = createService();
    prisma.media.count.mockResolvedValue(20);

    await expect(
      service.presign('user-1', 'business-1', {
        kind: MediaKind.GALLERY,
        mimeType: 'image/png',
        sizeBytes: 128,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects confirmation of an object outside the business prefix', async () => {
    const { service } = createService();

    await expect(
      service.confirm('user-1', 'business-1', {
        kind: MediaKind.LOGO,
        mimeType: 'image/png',
        sizeBytes: 128,
        objectKey: 'businesses/other-business/logo/file.png',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('replaces an existing single-image kind on confirmation', async () => {
    const { service, prisma, storage } = createService();
    storage.head.mockResolvedValue({ size: 128, contentType: 'image/png' });
    prisma.media.findMany.mockResolvedValue([
      { id: 'old-media', objectKey: 'businesses/business-1/logo/old.png' },
    ]);
    prisma.media.deleteMany.mockResolvedValue({ count: 1 });
    storage.delete.mockResolvedValue(undefined);
    prisma.media.create.mockResolvedValue({ id: 'new-media' });

    await service.confirm('user-1', 'business-1', {
      kind: MediaKind.LOGO,
      mimeType: 'image/png',
      sizeBytes: 128,
      objectKey: 'businesses/business-1/logo/new.png',
    });

    expect(prisma.media.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['old-media'] } },
    });
    expect(storage.delete).toHaveBeenCalledWith('businesses/business-1/logo/old.png');
    expect(prisma.media.create).toHaveBeenCalled();
  });
});
