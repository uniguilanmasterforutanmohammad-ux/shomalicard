import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PrismaService } from '../prisma/prisma.service';
import type { DirectoryQueryDto, DirectorySort } from './dto/directory-query.dto';

interface ListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface BoostRow {
  type: 'LADDER' | 'TOP_POSITION';
  startsAt: Date;
  endsAt: Date;
  city: { slug: string } | null;
  category: { slug: string } | null;
}

interface SortableRow {
  name: string;
  publishedAt: Date | null;
  createdAt: Date;
  rating: number | null;
  reviewCount: number;
  topActive: boolean;
  ladderAt: Date | null;
}

@Injectable()
export class DirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async businessCards(query: DirectoryQueryDto) {
    const now = new Date();
    const where: Prisma.BusinessWhereInput = {
      status: 'PUBLISHED',
      card: { is: { isActive: true } },
      ...(query.city ? { city: { is: { slug: query.city } } } : {}),
      ...(query.category ? { category: { is: { slug: query.category } } } : {}),
      ...this.textFilter(query.q),
    };

    const rows = await this.prisma.business.findMany({
      where,
      select: {
        id: true,
        slug: true,
        name: true,
        tagline: true,
        description: true,
        publishedAt: true,
        createdAt: true,
        city: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
        card: { select: { headline: true, phone: true, website: true } },
        bioLink: { select: { isActive: true } },
        media: { where: { kind: 'LOGO' }, take: 1, select: { objectKey: true } },
        reviews: { where: { status: 'PUBLISHED' }, select: { rating: true } },
        _count: { select: { likes: true, saves: true } },
        boosts: {
          where: { endsAt: { gt: now } },
          select: {
            type: true,
            startsAt: true,
            endsAt: true,
            city: { select: { slug: true } },
            category: { select: { slug: true } },
          },
        },
      },
    });

    const linkRules = await this.entitlements.linkRulesMap(rows.map((row) => row.id));

    const mapped = rows.map((row) => {
      const rating = this.averageRating(row.reviews);
      const reviewCount = row.reviews.length;
      const boost = this.boostState(row.boosts, query);
      const rules = linkRules.get(row.id);
      const phoneVisible = rules ? rules.phone.display : true;
      const websiteVisible = rules ? rules.website.display : true;

      return {
        sortable: {
          name: row.name,
          publishedAt: row.publishedAt,
          createdAt: row.createdAt,
          rating,
          reviewCount,
          topActive: boost.topApplied,
          ladderAt: boost.ladderAt,
        } satisfies SortableRow,
        item: {
          id: row.id,
          slug: row.slug,
          name: row.name,
          tagline: row.tagline,
          description: row.description,
          publishedAt: row.publishedAt,
          city: row.city,
          category: row.category,
          headline: row.card?.headline ?? null,
          phone: phoneVisible ? (row.card?.phone ?? null) : null,
          website: websiteVisible ? (row.card?.website ?? null) : null,
          logoUrl: this.mediaUrl(row.media[0]?.objectKey),
          rating,
          reviewCount,
          likeCount: row._count.likes,
          saveCount: row._count.saves,
          hasCard: true,
          hasBioLink: Boolean(row.bioLink?.isActive),
          boost: { ladder: boost.ladder, top: boost.topActive },
        },
      };
    });

    mapped.sort((a, b) => this.compare(a.sortable, b.sortable, query.sort));
    const total = mapped.length;
    const items = mapped
      .slice((query.page - 1) * query.limit, (query.page - 1) * query.limit + query.limit)
      .map((entry) => entry.item);

    return { items, meta: this.meta(query, total) };
  }

  async biolinks(query: DirectoryQueryDto) {
    const now = new Date();
    const where: Prisma.BusinessWhereInput = {
      status: 'PUBLISHED',
      bioLink: { is: { isActive: true } },
      ...(query.city ? { city: { is: { slug: query.city } } } : {}),
      ...(query.category ? { category: { is: { slug: query.category } } } : {}),
      ...this.textFilter(query.q),
    };

    const rows = await this.prisma.business.findMany({
      where,
      select: {
        id: true,
        slug: true,
        name: true,
        tagline: true,
        publishedAt: true,
        createdAt: true,
        city: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
        bioLink: { select: { title: true, bio: true } },
        card: { select: { isActive: true } },
        media: { where: { kind: 'AVATAR' }, take: 1, select: { objectKey: true } },
        reviews: { where: { status: 'PUBLISHED' }, select: { rating: true } },
        _count: { select: { likes: true, saves: true } },
        boosts: {
          where: { endsAt: { gt: now } },
          select: {
            type: true,
            startsAt: true,
            endsAt: true,
            city: { select: { slug: true } },
            category: { select: { slug: true } },
          },
        },
      },
    });

    const mapped = rows.map((row) => {
      const rating = this.averageRating(row.reviews);
      const reviewCount = row.reviews.length;
      const boost = this.boostState(row.boosts, query);

      return {
        sortable: {
          name: row.name,
          publishedAt: row.publishedAt,
          createdAt: row.createdAt,
          rating,
          reviewCount,
          topActive: boost.topApplied,
          ladderAt: boost.ladderAt,
        } satisfies SortableRow,
        item: {
          id: row.id,
          slug: row.slug,
          name: row.name,
          tagline: row.tagline,
          publishedAt: row.publishedAt,
          city: row.city,
          category: row.category,
          title: row.bioLink?.title ?? row.name,
          bio: row.bioLink?.bio ?? null,
          avatarUrl: this.mediaUrl(row.media[0]?.objectKey),
          rating,
          reviewCount,
          likeCount: row._count.likes,
          saveCount: row._count.saves,
          hasCard: Boolean(row.card?.isActive),
          hasBioLink: true,
          boost: { ladder: boost.ladder, top: boost.topActive },
        },
      };
    });

    mapped.sort((a, b) => this.compare(a.sortable, b.sortable, query.sort));
    const total = mapped.length;
    const items = mapped
      .slice((query.page - 1) * query.limit, (query.page - 1) * query.limit + query.limit)
      .map((entry) => entry.item);

    return { items, meta: this.meta(query, total) };
  }

  async filters() {
    const [cities, categories] = await this.prisma.$transaction([
      this.prisma.city.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: { slug: true, name: true },
      }),
      this.prisma.category.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: { slug: true, name: true },
      }),
    ]);

    return { cities, categories };
  }

  private boostState(boosts: BoostRow[], query: DirectoryQueryDto) {
    const ladder = boosts.filter((boost) => boost.type === 'LADDER');
    const topBoosts = boosts.filter((boost) => boost.type === 'TOP_POSITION');
    const topApplied = topBoosts.some(
      (boost) => boost.type === 'TOP_POSITION' && this.scopeMatches(boost, query),
    );
    const ladderAt =
      ladder.length > 0
        ? new Date(Math.max(...ladder.map((boost) => boost.startsAt.getTime())))
        : null;

    return {
      ladder: ladder.length > 0,
      ladderAt,
      topActive: topBoosts.length > 0,
      topApplied,
    };
  }

  private scopeMatches(boost: BoostRow, query: DirectoryQueryDto): boolean {
    if (boost.city && boost.city.slug !== query.city) return false;
    if (boost.category && boost.category.slug !== query.category) return false;
    return true;
  }

  private compare(a: SortableRow, b: SortableRow, sort: DirectorySort): number {
    if (a.topActive !== b.topActive) return a.topActive ? -1 : 1;

    if (sort === 'alpha') {
      return a.name.localeCompare(b.name, 'fa');
    }

    if (sort === 'rating') {
      const ratingDiff = (b.rating ?? -1) - (a.rating ?? -1);
      if (ratingDiff !== 0) return ratingDiff;
      return b.reviewCount - a.reviewCount;
    }

    if (sort === 'reviews') {
      const reviewDiff = b.reviewCount - a.reviewCount;
      if (reviewDiff !== 0) return reviewDiff;
      return (b.rating ?? -1) - (a.rating ?? -1);
    }

    const aNewest = (a.ladderAt ?? a.publishedAt ?? a.createdAt).getTime();
    const bNewest = (b.ladderAt ?? b.publishedAt ?? b.createdAt).getTime();
    return bNewest - aNewest;
  }

  private textFilter(q?: string): Prisma.BusinessWhereInput {
    if (!q) return {};
    return {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { tagline: { contains: q, mode: 'insensitive' } },
      ],
    };
  }

  private averageRating(reviews: { rating: number }[]): number | null {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((total, review) => total + review.rating, 0);
    return Number((sum / reviews.length).toFixed(1));
  }

  private meta(query: DirectoryQueryDto, total: number): ListMeta {
    return {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(Math.ceil(total / query.limit), 1),
    };
  }

  private mediaUrl(objectKey?: string): string | null {
    const base = this.config.get<string>('S3_PUBLIC_URL');
    if (!base || !objectKey) return null;
    return `${base.replace(/\/$/, '')}/${objectKey}`;
  }
}
