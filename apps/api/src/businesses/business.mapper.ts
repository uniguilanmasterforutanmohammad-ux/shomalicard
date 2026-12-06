import type { Prisma } from '@prisma/client';
import type { LinkInputDto } from './dto/business-input.dto';

export const businessDetailInclude = {
  city: { select: { id: true, slug: true, name: true } },
  category: { select: { id: true, slug: true, name: true } },
  card: true,
  bioLink: true,
  profile: true,
  media: { orderBy: { createdAt: 'asc' } },
  reviews: {
    where: { status: 'PUBLISHED' },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { author: { select: { id: true, displayName: true } } },
  },
} satisfies Prisma.BusinessInclude;

export type BusinessWithDetail = Prisma.BusinessGetPayload<{
  include: typeof businessDetailInclude;
}>;

export interface BusinessDetail {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  status: string;
  publishedAt: Date | null;
  reviewNote: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  city: { id: string; slug: string; name: string } | null;
  category: { id: string; slug: string; name: string } | null;
  card: {
    headline: string | null;
    about: string | null;
    phone: string | null;
    phones: string[];
    whatsapp: string | null;
    website: string | null;
    email: string | null;
    address: string | null;
    bankName: string | null;
    bankCardNumber: string | null;
    bankCardHolder: string | null;
    bankSheba: string | null;
    bankCardInBioLink: boolean;
    bankCardInCard: boolean;
    socialLinks: LinkInputDto[];
    isActive: boolean;
  } | null;
  bioLink: {
    title: string | null;
    bio: string | null;
    links: LinkInputDto[];
    isActive: boolean;
  } | null;
  profile: {
    headline: string | null;
    about: string | null;
    galleryEnabled: boolean;
    reviewsEnabled: boolean;
    ratingEnabled: boolean;
  } | null;
  media: {
    id: string;
    kind: string;
    url: string | null;
    mimeType: string;
    sizeBytes: number;
    width: number | null;
    height: number | null;
  }[];
  reviews: {
    id: string;
    rating: number;
    comment: string | null;
    authorName: string | null;
    createdAt: Date;
  }[];
  rating: number | null;
  reviewCount: number;
  /** Public responses only: whether the plan exposes contact methods. */
  contactInfoEnabled?: boolean;
}

export function toBusinessDetail(
  business: BusinessWithDetail,
  mediaUrl: (objectKey?: string) => string | null,
): BusinessDetail {
  const reviews = business.reviews.map((review) => ({
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    authorName: review.authorName ?? review.author?.displayName ?? null,
    createdAt: review.createdAt,
  }));

  return {
    id: business.id,
    slug: business.slug,
    name: business.name,
    tagline: business.tagline,
    description: business.description,
    status: business.status,
    publishedAt: business.publishedAt,
    reviewNote: business.reviewNote,
    reviewedAt: business.reviewedAt,
    createdAt: business.createdAt,
    updatedAt: business.updatedAt,
    city: business.city,
    category: business.category,
    card: business.card
      ? {
          headline: business.card.headline,
          about: business.card.about,
          phone: business.card.phone,
          phones: business.card.phones,
          whatsapp: business.card.whatsapp,
          website: business.card.website,
          email: business.card.email,
          address: business.card.address,
          bankName: business.card.bankName,
          bankCardNumber: business.card.bankCardNumber,
          bankCardHolder: business.card.bankCardHolder,
          bankSheba: business.card.bankSheba,
          bankCardInBioLink: business.card.bankCardInBioLink,
          bankCardInCard: business.card.bankCardInCard,
          socialLinks: asLinks(business.card.socialLinks),
          isActive: business.card.isActive,
        }
      : null,
    bioLink: business.bioLink
      ? {
          title: business.bioLink.title,
          bio: business.bioLink.bio,
          links: asLinks(business.bioLink.links),
          isActive: business.bioLink.isActive,
        }
      : null,
    profile: business.profile
      ? {
          headline: business.profile.headline,
          about: business.profile.about,
          galleryEnabled: business.profile.galleryEnabled,
          reviewsEnabled: business.profile.reviewsEnabled,
          ratingEnabled: business.profile.ratingEnabled,
        }
      : null,
    media: business.media.map((item) => ({
      id: item.id,
      kind: item.kind,
      url: mediaUrl(item.objectKey),
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      width: item.width,
      height: item.height,
    })),
    reviews,
    rating: averageRating(reviews),
    reviewCount: reviews.length,
  };
}

export function asLinks(value: Prisma.JsonValue | null): LinkInputDto[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const record = item as Record<string, unknown>;
    if (typeof record.label !== 'string' || typeof record.url !== 'string') return [];
    return [
      {
        ...(typeof record.type === 'string' ? { type: record.type } : {}),
        label: record.label,
        url: record.url,
      },
    ];
  });
}

function averageRating(reviews: { rating: number }[]): number | null {
  if (reviews.length === 0) return null;
  const sum = reviews.reduce((total, review) => total + review.rating, 0);
  return Number((sum / reviews.length).toFixed(1));
}
