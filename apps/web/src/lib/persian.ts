// سازگاری با کدهای قدیمی؛ منبع اصلی توابع در `@/lib/utils` است.
export { dayBucket, fa, timeAgo } from './utils';

import { en } from './utils';

/** Persian/Arabic digits to Latin, keeping only the digits. */
function latinDigits(value: string): string {
  return en(value).replace(/\D/g, '');
}

/** Normalizes a card number to 16 Latin digits (spaces and Persian digits allowed). */
export function normalizeCardNumber(value: string): string {
  return latinDigits(value).slice(0, 16);
}

/** Normalizes an IBAN/Sheba value to its Latin alphanumeric form. */
export function normalizeIban(value: string): string {
  return en(value)
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

/** Groups an IBAN into blocks of four: «IR062960000000100324200001». */
export function formatIban(value: string): string {
  return value.replace(/(.{4})/g, '$1 ').trim();
}

/** Iranian bank card BINs (first six digits) mapped to the bank name. */
const CARD_BINS: Record<string, string> = {
  '603799': 'ملی',
  '610433': 'ملت',
  '991020': 'ملت',
  '603699': 'صادرات',
  '627648': 'صادرات',
  '585983': 'تجارت',
  '627393': 'تجارت',
  '589210': 'سپه',
  '603770': 'کشاورزی',
  '639217': 'کشاورزی',
  '628023': 'مسکن',
  '502229': 'پاسارگاد',
  '639347': 'پاسارگاد',
  '622106': 'پارسیان',
  '627884': 'پارسیان',
  '621986': 'سامان',
  '639346': 'سینا',
  '603604': 'شهر',
  '502806': 'شهر',
  '589463': 'رفاه کارگران',
  '627412': 'اقتصاد نوین',
  '639607': 'سرمایه',
  '502938': 'دی',
  '505785': 'ایران زمین',
  '627760': 'پست بانک',
  '502908': 'توسعه تعاون',
  '606373': 'قرض‌الحسنه مهر ایران',
  '636214': 'آینده',
  '585949': 'خاورمیانه',
  '627488': 'کارآفرین',
  '505416': 'گردشگری',
};

/** Detects the bank from a card number's first six digits. */
export function cardBank(value: string): string | null {
  const digits = normalizeCardNumber(value);
  if (digits.length < 6) return null;
  return CARD_BINS[digits.slice(0, 6)] ?? null;
}

/** Display label for a bank name. */
export function bankLabel(bank: string): string {
  return bank;
}
