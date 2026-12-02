import type { PlanInterval } from '@prisma/client';

export interface PlanPricingConfig {
  monthlyPriceToman: number;
  quarterlyDiscount: number;
  semiAnnualDiscount: number;
  yearlyDiscount: number;
  payPerUseMarkup: number;
}

export interface PlanPriceTable {
  monthly: number;
  quarterly: number;
  semiAnnual: number;
  yearly: number;
  payPerUse: number;
  hourlyPerUse: number;
}

export const HOURS_PER_MONTH = 720;

export function priceTableOf(config: PlanPricingConfig): PlanPriceTable {
  const monthly = Math.max(0, Math.round(config.monthlyPriceToman));
  const quarterlyDiscount = clamp(config.quarterlyDiscount, 0, 90);
  const semiAnnualDiscount = clamp(config.semiAnnualDiscount, 0, 90);
  const yearlyDiscount = clamp(config.yearlyDiscount, 0, 90);
  const markup = clamp(config.payPerUseMarkup, 0, 500);
  const payPerUse = Math.round(monthly * (1 + markup / 100));

  return {
    monthly,
    quarterly: Math.round(monthly * 3 * (1 - quarterlyDiscount / 100)),
    semiAnnual: Math.round(monthly * 6 * (1 - semiAnnualDiscount / 100)),
    yearly: Math.round(monthly * 12 * (1 - yearlyDiscount / 100)),
    payPerUse,
    hourlyPerUse: Math.max(1, Math.round(payPerUse / HOURS_PER_MONTH)),
  };
}

export function priceForInterval(interval: PlanInterval, config: PlanPricingConfig): number {
  const table = priceTableOf(config);
  switch (interval) {
    case 'MONTHLY':
      return table.monthly;
    case 'QUARTERLY':
      return table.quarterly;
    case 'SEMIANNUAL':
      return table.semiAnnual;
    case 'YEARLY':
      return table.yearly;
    case 'PAYG':
      return table.payPerUse;
  }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(Math.round(value), min), max);
}
