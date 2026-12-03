import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';
import type { BoostType, Plan, PlanInterval } from '@prisma/client';
import { priceForInterval } from '../admin/plan-pricing';
import {
  BOOST_SETTINGS_KEY,
  DEFAULT_BOOST_SETTINGS,
  normalizeBoostSettings,
} from '../boosts/boost-settings';
import { PrismaService } from '../prisma/prisma.service';
import {
  PayPingClient,
  isMissingProductError,
  type PayPingProductInput,
} from './payping.client';

const PLAN_INTERVALS: { interval: PlanInterval; label: string }[] = [
  { interval: 'MONTHLY', label: 'یک‌ماهه' },
  { interval: 'QUARTERLY', label: 'سه‌ماهه' },
  { interval: 'SEMIANNUAL', label: 'شش‌ماهه' },
  { interval: 'YEARLY', label: 'یک‌ساله' },
];

export interface PayPingCatalogEntry {
  key: string;
  kind: 'PLAN' | 'BOOST';
  title: string;
  description: string | null;
  amountToman: number;
  planId: string | null;
  planName: string | null;
  interval: PlanInterval | null;
  boostType: BoostType | null;
  skipReason?: string;
}

export interface PayPingCatalogItem extends PayPingCatalogEntry {
  productCode: string | null;
  syncedAt: Date | null;
  needsSync: boolean;
}

export interface PayPingSyncItem {
  key: string;
  kind: 'PLAN' | 'BOOST';
  title: string;
  action: 'created' | 'updated' | 'skipped' | 'failed';
  productCode: string | null;
  message?: string;
}

export interface PayPingSyncResult {
  configured: boolean;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  items: PayPingSyncItem[];
}

export interface PayPingWipeItem {
  code: string;
  title: string;
  ok: boolean;
  message?: string;
}

export interface PayPingWipeResult {
  configured: boolean;
  deleted: number;
  failed: number;
  items: PayPingWipeItem[];
}

@Injectable()
export class PayPingSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PayPingClient,
  ) {}

  async status() {
    const [plans, boostSetting, mappings] = await Promise.all([
      this.prisma.plan.findMany({
        where: { isActive: true },
        orderBy: [{ priceToman: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.adminSetting.findUnique({
        where: { key: BOOST_SETTINGS_KEY },
        select: { value: true },
      }),
      this.prisma.payPingProduct.findMany(),
    ]);

    const entries = [
      ...this.planEntries(plans),
      ...this.boostEntries(
        boostSetting ? normalizeBoostSettings(boostSetting.value) : DEFAULT_BOOST_SETTINGS,
      ),
    ];
    const byKey = new Map(mappings.map((mapping) => [mapping.key, mapping]));

    const items: PayPingCatalogItem[] = entries.map((entry) => {
      const mapping = byKey.get(entry.key);
      return {
        ...entry,
        productCode: mapping?.productCode ?? null,
        syncedAt: mapping?.syncedAt ?? null,
        needsSync:
          !entry.skipReason &&
          (!mapping || mapping.amountToman !== entry.amountToman || mapping.title !== entry.title),
      };
    });

    return { configured: this.payping.configured, items };
  }

  async syncAll(): Promise<PayPingSyncResult> {
    this.assertConfigured();
    const [plans, boostSetting] = await Promise.all([
      this.prisma.plan.findMany({
        where: { isActive: true },
        orderBy: [{ priceToman: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.adminSetting.findUnique({
        where: { key: BOOST_SETTINGS_KEY },
        select: { value: true },
      }),
    ]);

    const entries = [
      ...this.planEntries(plans),
      ...this.boostEntries(
        boostSetting ? normalizeBoostSettings(boostSetting.value) : DEFAULT_BOOST_SETTINGS,
      ),
    ];

    const items: PayPingSyncItem[] = [];
    for (const entry of entries) {
      items.push(await this.syncEntry(entry));
    }
    return summarize(items);
  }

  async syncOne(planId: string): Promise<PayPingSyncResult> {
    this.assertConfigured();
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) {
      throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'طرح پیدا نشد.' });
    }
    const items: PayPingSyncItem[] = [];
    for (const entry of this.planEntries([plan])) {
      items.push(await this.syncEntry(entry));
    }
    return summarize(items);
  }

  async syncBoosts(): Promise<PayPingSyncResult> {
    this.assertConfigured();
    const boostSetting = await this.prisma.adminSetting.findUnique({
      where: { key: BOOST_SETTINGS_KEY },
      select: { value: true },
    });
    const entries = this.boostEntries(
      boostSetting ? normalizeBoostSettings(boostSetting.value) : DEFAULT_BOOST_SETTINGS,
    );
    const items: PayPingSyncItem[] = [];
    for (const entry of entries) {
      items.push(await this.syncEntry(entry));
    }
    return summarize(items);
  }

  /**
   * Deletes every product in the PayPing account and clears the local product
   * mappings so the next sync creates fresh codes.
   */
  async wipeProducts(): Promise<PayPingWipeResult> {
    this.assertConfigured();
    const products: { code: string; title: string }[] = [];
    const pageSize = 50;
    for (let offset = 0; ; offset += pageSize) {
      const page = await this.payping.listProducts({ offset, limit: pageSize });
      const rows = Array.isArray(page) ? page : [];
      products.push(...rows.map((row) => ({ code: row.code, title: row.title })));
      if (rows.length < pageSize) break;
    }

    const items: PayPingWipeItem[] = [];
    for (const product of products) {
      try {
        await this.payping.deleteProduct(product.code);
        items.push({ ...product, ok: true });
      } catch (error) {
        items.push({
          ...product,
          ok: false,
          message: error instanceof Error ? error.message : 'حذف محصول ناموفق بود.',
        });
      }
    }

    await this.prisma.$transaction([
      this.prisma.payPingProduct.deleteMany(),
      this.prisma.plan.updateMany({
        data: { paypingProductCode: null, paypingSyncedAt: null },
      }),
      this.prisma.inquiryService.updateMany({
        data: { productCode: null, syncedAt: null },
      }),
    ]);

    return {
      configured: true,
      deleted: items.filter((item) => item.ok).length,
      failed: items.filter((item) => !item.ok).length,
      items,
    };
  }

  private planEntries(plans: Plan[]): PayPingCatalogEntry[] {
    const entries: PayPingCatalogEntry[] = [];
    for (const plan of plans) {
      const config = { ...plan, monthlyPriceToman: plan.monthlyPriceToman || plan.priceToman };
      for (const { interval, label } of PLAN_INTERVALS) {
        const amountToman = priceForInterval(interval, config);
        entries.push({
          key: `plan:${plan.id}:${interval}`,
          kind: 'PLAN',
          title: `${plan.name} — ${label}`,
          description: plan.description,
          amountToman,
          planId: plan.id,
          planName: plan.name,
          interval,
          boostType: null,
          ...(amountToman <= 0 ? { skipReason: 'قیمت این دوره صفر است.' } : {}),
        });
      }
    }
    return entries;
  }

  private boostEntries(settings: {
    ladder: { priceToman: number; durationDays: number };
    top: { pricePerDayToman: number; maxDays: number };
  }): PayPingCatalogEntry[] {
    return [
      {
        key: 'boost:ladder',
        kind: 'BOOST',
        title: `افزایش بازدید نردبانی — ${settings.ladder.durationDays} روزه`,
        description: `نمایش پله‌ای کسب‌وکار به مدت ${settings.ladder.durationDays} روز`,
        amountToman: settings.ladder.priceToman,
        planId: null,
        planName: null,
        interval: null,
        boostType: 'LADDER',
        ...(settings.ladder.priceToman <= 0 ? { skipReason: 'قیمت نردبان صفر است.' } : {}),
      },
      {
        key: 'boost:top',
        kind: 'BOOST',
        title: 'صدر جایگاه — روزانه',
        description: `هر روز ${settings.top.pricePerDayToman.toLocaleString('fa-IR')} تومان؛ حداکثر ${settings.top.maxDays.toLocaleString('fa-IR')} روز`,
        amountToman: settings.top.pricePerDayToman,
        planId: null,
        planName: null,
        interval: null,
        boostType: 'TOP_POSITION',
        ...(settings.top.pricePerDayToman <= 0 ? { skipReason: 'قیمت روزانه صفر است.' } : {}),
      },
    ];
  }

  private async syncEntry(entry: PayPingCatalogEntry): Promise<PayPingSyncItem> {
    const base = {
      key: entry.key,
      kind: entry.kind,
      title: entry.title,
    };

    if (entry.skipReason) {
      return { ...base, action: 'skipped', productCode: null, message: entry.skipReason };
    }

    const payload: PayPingProductInput = {
      title: entry.title,
      description: entry.description,
      amount: entry.amountToman,
      defineAmountByUser: false,
      quantity: 1,
      haveTax: false,
      unlimited: true,
    };

    try {
      const existing = await this.prisma.payPingProduct.findUnique({
        where: { key: entry.key },
      });

      // Plans synced before the per-interval catalog existed stored a single
      // product code on the plan row; reuse it for the monthly product.
      const legacyCode =
        !existing && entry.kind === 'PLAN' && entry.interval === 'MONTHLY' && entry.planId
          ? ((
              await this.prisma.plan.findUnique({
                where: { id: entry.planId },
                select: { paypingProductCode: true },
              })
            )?.paypingProductCode ?? null)
          : null;

      let productCode: string;
      let action: 'created' | 'updated';
      const codeToUpdate = existing?.productCode ?? legacyCode;
      if (codeToUpdate) {
        try {
          await this.payping.updateProduct(codeToUpdate, payload);
          productCode = codeToUpdate;
          action = 'updated';
        } catch (error) {
          // The stored code may belong to another account or a deleted item.
          // Create a fresh product and replace the stale mapping.
          if (!isMissingProductError(error)) throw error;
          const created = await this.payping.createProduct(payload);
          productCode = created.code;
          action = 'created';
        }
      } else {
        const created = await this.payping.createProduct(payload);
        productCode = created.code;
        action = 'created';
      }

      const syncedAt = new Date();
      await this.prisma.payPingProduct.upsert({
        where: { key: entry.key },
        create: {
          key: entry.key,
          kind: entry.kind,
          planId: entry.planId,
          interval: entry.interval,
          boostType: entry.boostType,
          title: entry.title,
          amountToman: entry.amountToman,
          productCode,
          syncedAt,
        },
        update: {
          title: entry.title,
          amountToman: entry.amountToman,
          productCode,
          syncedAt,
        },
      });

      if (entry.kind === 'PLAN' && entry.planId && entry.interval === 'MONTHLY') {
        await this.prisma.plan.update({
          where: { id: entry.planId },
          data: { paypingProductCode: productCode, paypingSyncedAt: syncedAt },
        });
      }

      return { ...base, action, productCode };
    } catch (error) {
      return {
        ...base,
        action: 'failed',
        productCode: null,
        message: error instanceof Error ? error.message : 'همگام‌سازی ناموفق بود.',
      };
    }
  }

  private assertConfigured(): void {
    if (!this.payping.configured) {
      throw new BadGatewayException({
        code: 'PAYPING_NOT_CONFIGURED',
        message: 'درگاه پی‌پینگ پیکربندی نشده است. توکن PAYPING_TOKEN را تنظیم کنید.',
      });
    }
  }
}

function summarize(items: PayPingSyncItem[]): PayPingSyncResult {
  return {
    configured: true,
    created: items.filter((item) => item.action === 'created').length,
    updated: items.filter((item) => item.action === 'updated').length,
    skipped: items.filter((item) => item.action === 'skipped').length,
    failed: items.filter((item) => item.action === 'failed').length,
    items,
  };
}
