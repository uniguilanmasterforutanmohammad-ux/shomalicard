import type { PlanInterval } from './types';

export interface PricingDraft {
  monthlyPriceToman: string;
  quarterlyDiscount: string;
  semiAnnualDiscount: string;
  yearlyDiscount: string;
  payPerUseMarkup: string;
}

export interface PriceTable {
  monthly: number;
  quarterly: number;
  semiAnnual: number;
  yearly: number;
  payPerUse: number;
  hourlyPerUse: number;
}

const HOURS_PER_MONTH = 720;

function clamp(value: string, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return min;
  return Math.min(Math.max(Math.round(parsed), min), max);
}

export function priceTableOf(draft: PricingDraft): PriceTable {
  const monthly = Math.max(0, Math.round(Number(draft.monthlyPriceToman) || 0));
  const quarterly = clamp(draft.quarterlyDiscount, 0, 90);
  const semiAnnual = clamp(draft.semiAnnualDiscount, 0, 90);
  const yearly = clamp(draft.yearlyDiscount, 0, 90);
  const markup = clamp(draft.payPerUseMarkup, 0, 500);
  const payPerUse = Math.round(monthly * (1 + markup / 100));

  return {
    monthly,
    quarterly: Math.round(monthly * 3 * (1 - quarterly / 100)),
    semiAnnual: Math.round(monthly * 6 * (1 - semiAnnual / 100)),
    yearly: Math.round(monthly * 12 * (1 - yearly / 100)),
    payPerUse,
    hourlyPerUse: Math.max(1, Math.round(payPerUse / HOURS_PER_MONTH)),
  };
}

export function priceForInterval(interval: PlanInterval, table: PriceTable): number {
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
