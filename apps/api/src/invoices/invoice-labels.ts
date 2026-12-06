import type { PaymentPurpose, PlanInterval } from '@prisma/client';

export const INTERVAL_LABELS: Record<PlanInterval, string> = {
  MONTHLY: 'یک‌ماهه',
  QUARTERLY: 'سه‌ماهه',
  SEMIANNUAL: 'شش‌ماهه',
  YEARLY: 'یک‌ساله',
  PAYG: 'مصرفی',
};

export const PURPOSE_LABELS: Record<PaymentPurpose, string> = {
  PLAN_UPGRADE: 'ارتقای اشتراک',
  PLAN_RENEW: 'تمدید اشتراک',
  BOOST: 'افزایش بازدید',
  VERIFICATION: 'احراز هویت',
  ASSET_INQUIRY: 'استعلام شماره/کارت',
  WALLET_TOPUP: 'شارژ کیف پول',
};

export const BOOST_TYPE_LABELS = {
  LADDER: 'افزایش بازدید نردبانی',
  TOP_POSITION: 'صدر جایگاه',
} as const;
