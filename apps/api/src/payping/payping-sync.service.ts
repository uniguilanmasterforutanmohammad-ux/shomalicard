import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';
import type { Plan } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PayPingClient, type PayPingProductInput } from './payping.client';

export interface PayPingSyncItem {
  planId: string;
  code: string;
  name: string;
  action: 'created' | 'updated' | 'skipped' | 'failed';
  paypingProductCode: string | null;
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

@Injectable()
export class PayPingSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PayPingClient,
  ) {}

  async status() {
    const plans = await this.prisma.plan.findMany({
      orderBy: [{ priceToman: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        priceToman: true,
        isActive: true,
        paypingProductCode: true,
        paypingSyncedAt: true,
        updatedAt: true,
      },
    });

    return {
      configured: this.payping.configured,
      plans: plans.map((plan) => ({
        ...plan,
        synced: plan.paypingProductCode !== null,
        needsSync:
          plan.priceToman > 0 &&
          (plan.paypingProductCode === null ||
            plan.paypingSyncedAt === null ||
            plan.paypingSyncedAt.getTime() + 2_000 < plan.updatedAt.getTime()),
      })),
    };
  }

  async syncAll(): Promise<PayPingSyncResult> {
    this.assertConfigured();
    const plans = await this.prisma.plan.findMany({
      orderBy: [{ priceToman: 'asc' }, { name: 'asc' }],
    });
    const items: PayPingSyncItem[] = [];
    for (const plan of plans) {
      items.push(await this.syncPlan(plan));
    }
    return summarize(items);
  }

  async syncOne(planId: string): Promise<PayPingSyncResult> {
    this.assertConfigured();
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) {
      throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'طرح پیدا نشد.' });
    }
    return summarize([await this.syncPlan(plan)]);
  }

  private async syncPlan(plan: Plan): Promise<PayPingSyncItem> {
    const base = {
      planId: plan.id,
      code: plan.code,
      name: plan.name,
      paypingProductCode: plan.paypingProductCode,
    };

    if (plan.priceToman <= 0) {
      return {
        ...base,
        action: 'skipped',
        message: 'طرح رایگان است و محصول پرداختی برای آن ساخته نمی‌شود.',
      };
    }

    const payload: PayPingProductInput = {
      title: plan.name,
      description: plan.description,
      amount: plan.priceToman,
      defineAmountByUser: false,
      quantity: 1,
      haveTax: false,
      unlimited: true,
    };

    try {
      if (plan.paypingProductCode) {
        await this.payping.updateProduct(plan.paypingProductCode, payload);
        await this.prisma.plan.update({
          where: { id: plan.id },
          data: { paypingSyncedAt: new Date() },
        });
        return { ...base, action: 'updated' };
      }

      const created = await this.payping.createProduct(payload);
      await this.prisma.plan.update({
        where: { id: plan.id },
        data: { paypingProductCode: created.code, paypingSyncedAt: new Date() },
      });
      return { ...base, action: 'created', paypingProductCode: created.code };
    } catch (error) {
      return {
        ...base,
        action: 'failed',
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
