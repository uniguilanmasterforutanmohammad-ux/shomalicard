export type ClassValue = string | number | bigint | null | undefined | false | ClassValue[];

/** Minimal class joiner (swap for clsx + tailwind-merge when the library grows). */
export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];
  for (const i of inputs) {
    if (!i) continue;
    if (Array.isArray(i)) {
      const nested = cn(...i);
      if (nested) out.push(nested);
    } else {
      out.push(String(i));
    }
  }
  return out.join(' ');
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** Convert Latin digits in a string/number to Persian digits: 1405 -> ۱۴۰۵ */
export function fa(value: string | number): string {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

/** Persian digits back to Latin (for parsing user input). */
export function en(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/** Thousands-separated Persian number: 12450000 -> ۱۲٬۴۵۰٬۰۰۰ */
export function faNumber(value: number): string {
  return fa(Math.round(value).toLocaleString('en-US')).replace(/,/g, '٬');
}

/** Amount in toman with unit: 12450000 -> ۱۲٬۴۵۰٬۰۰۰ تومان */
export function formatToman(value: number): string {
  return `${faNumber(value)} تومان`;
}

/** Percent with Persian digits and the Persian percent sign: 18 -> ۱۸٪ */
export function faPercent(value: number, digits = 0): string {
  return `${fa(value.toFixed(digits))}٪`;
}

/** Decimal with Persian digits and the Persian decimal separator: 4.8 -> ۴٫۸ */
export function faDecimal(value: number, digits = 1): string {
  return fa(value.toFixed(digits)).replace('.', '٫');
}

/** File size in Persian: 1258291 -> ۱٫۲ مگابایت */
export function faFileSize(bytes: number): string {
  if (bytes < 1024) return `${fa(bytes)} بایت`;
  if (bytes < 1024 ** 2) return `${fa((bytes / 1024).toFixed(0))} کیلوبایت`;
  return `${fa((bytes / 1024 ** 2).toFixed(1)).replace('.', '٫')} مگابایت`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function timeAgo(date: Date | string): string {
  const then = date instanceof Date ? date.getTime() : new Date(date).getTime();
  const diff = Math.max(0, Date.now() - then);

  if (diff < MINUTE) return 'همین حالا';
  if (diff < HOUR) return `${fa(Math.floor(diff / MINUTE))} دقیقه پیش`;
  if (diff < DAY) return `${fa(Math.floor(diff / HOUR))} ساعت پیش`;
  if (diff < 2 * DAY) return 'دیروز';
  if (diff < 30 * DAY) return `${fa(Math.floor(diff / DAY))} روز پیش`;
  if (diff < 365 * DAY) return `${fa(Math.floor(diff / (30 * DAY)))} ماه پیش`;
  return `${fa(Math.floor(diff / (365 * DAY)))} سال پیش`;
}

export function dayBucket(date: Date | string, now = new Date()): 'امروز' | 'دیروز' | 'قدیمی‌تر' {
  const then = startOfDay(new Date(date));
  const today = startOfDay(now);
  const days = Math.floor((today - then) / DAY);
  if (days <= 0) return 'امروز';
  if (days === 1) return 'دیروز';
  return 'قدیمی‌تر';
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
