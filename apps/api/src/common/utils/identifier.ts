import { BadRequestException } from '@nestjs/common';
import type { OtpChannel } from '@prisma/client';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const IRAN_MOBILE_PATTERN = /^9\d{9}$/;

export interface NormalizedIdentifier {
  channel: OtpChannel;
  value: string;
}

export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/[\s\-()]/g, '');

  if (digits.startsWith('+98')) digits = digits.slice(3);
  else if (digits.startsWith('0098')) digits = digits.slice(4);
  else if (digits.startsWith('98') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = digits.slice(1);

  if (!IRAN_MOBILE_PATTERN.test(digits)) return null;
  return `+98${digits}`;
}

export function toIranLocalPhone(phone: string): string {
  return `0${phone.slice(3)}`;
}

export function parseIdentifier(raw: string): NormalizedIdentifier {
  const value = raw.trim();

  if (value.includes('@')) {
    const email = value.toLowerCase();
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      throw new BadRequestException({
        code: 'INVALID_IDENTIFIER',
        message: 'یک شماره موبایل ایرانی یا ایمیل معتبر وارد کنید.',
      });
    }
    return { channel: 'EMAIL', value: email };
  }

  const phone = normalizePhone(value);
  if (!phone) {
    throw new BadRequestException({
      code: 'INVALID_IDENTIFIER',
      message: 'یک شماره موبایل ایرانی یا ایمیل معتبر وارد کنید.',
    });
  }
  return { channel: 'SMS', value: phone };
}
