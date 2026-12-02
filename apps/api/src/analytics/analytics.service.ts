import { Injectable } from '@nestjs/common';
import type { UsageMetric } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { TrackableMetric } from './dto/record-view.dto';

const VIEW_METRICS: UsageMetric[] = ['CARD_VIEW', 'BIOLINK_VIEW', 'PROFILE_VIEW'];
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
      return { businesses: [], totals: emptyTotals(), last30Days: emptyTotals() };

    const [all, recent] = await Promise.all([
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
    ]);

    const allMap = toMetricMap(all);
    const recentMap = toMetricMap(recent);
    const totals = emptyTotals();
    const last30Days = emptyTotals();

    const items = businesses.map((business) => {
      const itemTotals = allMap.get(business.id) ?? emptyTotals();
      const itemRecent = recentMap.get(business.id) ?? emptyTotals();
      addTotals(totals, itemTotals);
      addTotals(last30Days, itemRecent);

      return {
        id: business.id,
        name: business.name,
        slug: business.slug,
        status: business.status,
        totals: { ...itemTotals, total: sumTotals(itemTotals) },
        last30Days: { ...itemRecent, total: sumTotals(itemRecent) },
        activeBoosts: business.boosts.map((boost) => ({
          type: boost.type,
          endsAt: boost.endsAt,
        })),
      };
    });

    return {
      businesses: items,
      totals: { ...totals, total: sumTotals(totals) },
      last30Days: { ...last30Days, total: sumTotals(last30Days) },
    };
  }
}

function emptyTotals(): MetricTotals {
  return { CARD_VIEW: 0, BIOLINK_VIEW: 0, PROFILE_VIEW: 0 };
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
}

function sumTotals(totals: MetricTotals): number {
  return totals.CARD_VIEW + totals.BIOLINK_VIEW + totals.PROFILE_VIEW;
}
