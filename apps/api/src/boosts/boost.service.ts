import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BoostType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  BOOST_SETTINGS_KEY,
  DEFAULT_BOOST_SETTINGS,
  normalizeBoostSettings,
  type BoostSettings,
} from './boost-settings';
import type { PurchaseBoostDto } from './dto/purchase-boost.dto';

const DAY_MS = 86_400_000;

@Injectable()
export class BoostService {
  constructor(private readonly prisma: PrismaService) {}

  async settings(): Promise<BoostSettings> {
    const setting = await this.prisma.adminSetting.findUnique({
      where: { key: BOOST_SETTINGS_KEY },
      select: { value: true },
    });
    return setting ? normalizeBoostSettings(setting.value) : DEFAULT_BOOST_SETTINGS;
  }

  async saveSettings(value: BoostSettings): Promise<BoostSettings> {
    const normalized = normalizeBoostSettings(value);
    await this.prisma.adminSetting.upsert({
      where: { key: BOOST_SETTINGS_KEY },
      create: { key: BOOST_SETTINGS_KEY, value: normalized as never },
      update: { value: normalized as never },
    });
    return normalized;
  }

  async options(userId: string, businessId: string) {
    const business = await this.ownedBusiness(userId, businessId);
    const [settings, active] = await Promise.all([
      this.settings(),
      this.activeForBusiness(businessId),
    ]);

    return {
      settings,
      business,
      active,
    };
  }

  async purchase(userId: string, dto: PurchaseBoostDto) {
    const prepared = await this.preparePurchase(userId, dto);
    const boost = await this.applyPurchase(prepared);
    return { boost, settings: await this.settings() };
  }

  async preparePurchase(userId: string, dto: PurchaseBoostDto) {
    const business = await this.ownedBusiness(userId, dto.businessId);
    const settings = await this.settings();

    let days: number;
    let priceToman: number;
    if (dto.type === 'LADDER') {
      days = settings.ladder.durationDays;
      priceToman = settings.ladder.priceToman;
    } else {
      days = dto.days ?? 1;
      if (days < 1 || days > settings.top.maxDays) {
        throw new BadRequestException({
          code: 'BOOST_DAYS_INVALID',
          message: `مدت صدر جایگاه باید بین ۱ و ${settings.top.maxDays.toLocaleString('fa-IR')} روز باشد.`,
          maxDays: settings.top.maxDays,
        });
      }
      priceToman = settings.top.pricePerDayToman * days;
    }

    return { business, type: dto.type as BoostType, days, priceToman };
  }

  async applyPurchase(prepared: {
    business: { id: string; cityId: string | null; categoryId: string | null };
    type: BoostType;
    days: number;
    priceToman: number;
  }) {
    return this.prisma.$transaction((tx) => this.applyPurchaseTx(tx, prepared));
  }

  async applyPurchaseTx(
    tx: Prisma.TransactionClient,
    prepared: {
      business: { id: string; cityId: string | null; categoryId: string | null };
      type: BoostType;
      days: number;
      priceToman: number;
    },
  ) {
    const now = new Date();
    const latest = await tx.businessBoost.findFirst({
      where: { businessId: prepared.business.id, type: prepared.type, endsAt: { gt: now } },
      orderBy: { endsAt: 'desc' },
      select: { endsAt: true },
    });
    const startsAt = latest?.endsAt && latest.endsAt > now ? latest.endsAt : now;
    const endsAt = new Date(startsAt.getTime() + prepared.days * DAY_MS);

    return tx.businessBoost.create({
      data: {
        businessId: prepared.business.id,
        type: prepared.type,
        cityId: prepared.business.cityId,
        categoryId: prepared.business.categoryId,
        days: prepared.days,
        priceToman: prepared.priceToman,
        startsAt,
        endsAt,
      },
    });
  }

  async activeForBusiness(businessId: string) {
    const now = new Date();
    return this.prisma.businessBoost.findMany({
      where: { businessId, endsAt: { gt: now } },
      orderBy: { endsAt: 'desc' },
      select: {
        id: true,
        type: true,
        days: true,
        priceToman: true,
        startsAt: true,
        endsAt: true,
        city: { select: { slug: true, name: true } },
        category: { select: { slug: true, name: true } },
      },
    });
  }

  async activeForUser(userId: string) {
    return this.prisma.businessBoost.findMany({
      where: { business: { ownerId: userId }, endsAt: { gt: new Date() } },
      orderBy: { endsAt: 'desc' },
      select: {
        id: true,
        businessId: true,
        type: true,
        days: true,
        priceToman: true,
        startsAt: true,
        endsAt: true,
        business: { select: { name: true, slug: true } },
      },
    });
  }

  private async ownedBusiness(userId: string, businessId: string) {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, ownerId: userId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        cityId: true,
        categoryId: true,
        city: { select: { slug: true, name: true } },
        category: { select: { slug: true, name: true } },
      },
    });
    if (!business) {
      throw new NotFoundException({
        code: 'BUSINESS_NOT_FOUND',
        message: 'کسب‌وکار پیدا نشد.',
      });
    }
    if (business.status !== 'PUBLISHED') {
      throw new ForbiddenException({
        code: 'BUSINESS_NOT_PUBLISHED',
        message: 'برای خرید افزایش بازدید، کسب‌وکار باید منتشر شده باشد.',
      });
    }
    return business;
  }
}
