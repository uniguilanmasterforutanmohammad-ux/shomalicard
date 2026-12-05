import { Injectable } from '@nestjs/common';
import type { UsageMetric } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { TrackableMetric } from './dto/record-view.dto';

const VIEW_METRICS: UsageMetric[] = ['CARD_VIEW', 'BIOLINK_VIEW', 'PROFILE_VIEW', 'CONTACT_CLICK'];
const DAY_MS = 86_400_000;

type MetricTotals = Record<TrackableMetric, number>;

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordView(slug: string, metric: TrackableMetric) {
    const business = await this.prisma.business.findFirst({
      where: { slug, status: 'PUBLISHED' },
      select: { id: true },
    });
    if (!business) return { recorded: false };

    const periodStart = new Date();
    periodStart.setUTCHours(0, 0, 0, 0);
    await this.prisma.usageRecord.create({
      data: { businessId: business.id, metric, periodStart },
    });
    return { recorded: true };
  }

  async overview(userId: string) {
    const now = new Date();
    const since = new Date(now.getTime() - 30 * DAY_MS);
    const businesses = await this.prisma.business.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        boosts: {
          where: { endsAt: { gt: now } },
          orderBy: { endsAt: 'desc' },
          select: { type: true, endsAt: true },
        },
      },
    });
    const ids = businesses.map((business) => business.id);
    if (ids.length === 0)
      return {
        businesses: [],
        totals: { ...emptyTotals(), total: 0, likes: 0, saves: 0 },
        last30Days: { ...emptyTotals(), total: 0, likes: 0, saves: 0 },
      };

    const [all, recent, likes, saves, recentLikes, recentSaves] = await Promise.all([
      this.prisma.usageRecord.groupBy({
        by: ['businessId', 'metric'],
        where: { businessId: { in: ids }, metric: { in: VIEW_METRICS } },
        _sum: { quantity: true },
      }),
      this.prisma.usageRecord.groupBy({
        by: ['businessId', 'metric'],
        where: {
          businessId: { in: ids },
          metric: { in: VIEW_METRICS },
          periodStart: { gte: since },
        },
        _sum: { quantity: true },
      }),
      this.prisma.businessLike.groupBy({
        by: ['businessId'],
        where: { businessId: { in: ids } },
        _count: { _all: true },
      }),
      this.prisma.businessSave.groupBy({
        by: ['businessId'],
        where: { businessId: { in: ids } },
        _count: { _all: true },
      }),
      this.prisma.businessLike.groupBy({
        by: ['businessId'],
        where: { businessId: { in: ids }, createdAt: { gte: since } },
        _count: { _all: true },
      }),
      this.prisma.businessSave.groupBy({
        by: ['businessId'],
        where: { businessId: { in: ids }, createdAt: { gte: since } },
        _count: { _all: true },
      }),
    ]);

    const allMap = toMetricMap(all);
    const recentMap = toMetricMap(recent);
    const likeMap = toCountMap(likes);
    const saveMap = toCountMap(saves);
    const recentLikeMap = toCountMap(recentLikes);
    const recentSaveMap = toCountMap(recentSaves);
    const totals = emptyTotals();
    const last30Days = emptyTotals();
    let totalLikes = 0;
    let totalSaves = 0;
    let recentTotalLikes = 0;
    let recentTotalSaves = 0;

    const items = businesses.map((business) => {
      const itemTotals = allMap.get(business.id) ?? emptyTotals();
      const itemRecent = recentMap.get(business.id) ?? emptyTotals();
      const itemLikes = likeMap.get(business.id) ?? 0;
      const itemSaves = saveMap.get(business.id) ?? 0;
      const itemRecentLikes = recentLikeMap.get(business.id) ?? 0;
      const itemRecentSaves = recentSaveMap.get(business.id) ?? 0;
      addTotals(totals, itemTotals);
      addTotals(last30Days, itemRecent);
      totalLikes += itemLikes;
      totalSaves += itemSaves;
      recentTotalLikes += itemRecentLikes;
      recentTotalSaves += itemRecentSaves;

      return {
        id: business.id,
        name: business.name,
        slug: business.slug,
        status: business.status,
        totals: {
          ...itemTotals,
          total: sumTotals(itemTotals),
          likes: itemLikes,
          saves: itemSaves,
        },
        last30Days: {
          ...itemRecent,
          total: sumTotals(itemRecent),
          likes: itemRecentLikes,
          saves: itemRecentSaves,
        },
        activeBoosts: business.boosts.map((boost) => ({
          type: boost.type,
          endsAt: boost.endsAt,
        })),
      };
    });

    return {
      businesses: items,
      totals: { ...totals, total: sumTotals(totals), likes: totalLikes, saves: totalSaves },
      last30Days: {
        ...last30Days,
        total: sumTotals(last30Days),
        likes: recentTotalLikes,
        saves: recentTotalSaves,
      },
    };
  }
}

function emptyTotals(): MetricTotals {
  return { CARD_VIEW: 0, BIOLINK_VIEW: 0, PROFILE_VIEW: 0, CONTACT_CLICK: 0 };
}

function toMetricMap(
  rows: { businessId: string | null; metric: UsageMetric; _sum: { quantity: number | null } }[],
): Map<string, MetricTotals> {
  const map = new Map<string, MetricTotals>();
  for (const row of rows) {
    if (!row.businessId || !VIEW_METRICS.includes(row.metric)) continue;
    const totals = map.get(row.businessId) ?? emptyTotals();
    totals[row.metric as TrackableMetric] += row._sum.quantity ?? 0;
    map.set(row.businessId, totals);
  }
  return map;
}

function addTotals(target: MetricTotals, source: MetricTotals): void {
  target.CARD_VIEW += source.CARD_VIEW;
  target.BIOLINK_VIEW += source.BIOLINK_VIEW;
  target.PROFILE_VIEW += source.PROFILE_VIEW;
  target.CONTACT_CLICK += source.CONTACT_CLICK;
}

function sumTotals(totals: MetricTotals): number {
  return totals.CARD_VIEW + totals.BIOLINK_VIEW + totals.PROFILE_VIEW + totals.CONTACT_CLICK;
}

function toCountMap(
  rows: { businessId: string | null; _count: { _all: number } }[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    if (!row.businessId) continue;
    map.set(row.businessId, row._count._all);
  }
  return map;
}
