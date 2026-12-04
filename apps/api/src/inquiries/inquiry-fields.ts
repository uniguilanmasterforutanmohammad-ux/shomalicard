import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export type InquiryFieldType =
  | 'text'
  | 'number'
  | 'nationalId'
  | 'mobile'
  | 'phone'
  | 'date'
  | 'iban'
  | 'card'
  | 'email'
  | 'boolean'
  | 'select';

export interface InquiryFieldOption {
  value: string;
  label: string;
  /**
   * Value sent to the provider when this option is selected. Lets a choice
   * like «مرد/زن» be submitted as a boolean while the UI keeps a readable
   * label. Falls back to `value` when omitted.
   */
  providerValue?: unknown;
}

export interface InquiryField {
  key: string;
  label: string;
  type: InquiryFieldType;
  required: boolean;
  placeholder?: string;
  options?: InquiryFieldOption[];
}

/**
 * Semantic identity of a field, used to merge forms across providers that use
 * different keys for the same value (nationalCode vs national_code, IBAN vs
 * iban). Free-form fields fall back to their key.
 */
export function fieldSemantic(field: InquiryField): string {
  switch (field.type) {
    case 'nationalId':
      return 'nationalId';
    case 'mobile':
      return 'mobile';
    case 'phone':
      return 'phone';
    case 'date':
      return 'date';
    case 'card':
      return 'card';
    case 'iban':
      return 'iban';
    case 'email':
      return 'email';
    default:
      return `key:${field.key}`;
  }
}

const DIGIT_MAP: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function toEnglishDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => DIGIT_MAP[digit] ?? digit);
}

export function parseFields(value: Prisma.JsonValue): InquiryField[] {
  if (!Array.isArray(value)) return [];
  const result: InquiryField[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const parsed: InquiryField = {
      key: String(item.key ?? ''),
      label: String(item.label ?? item.key ?? ''),
      type: (item.type as InquiryFieldType) ?? 'text',
      required: item.required !== false,
      placeholder: typeof item.placeholder === 'string' ? item.placeholder : undefined,
      options: Array.isArray(item.options) ? (item.options as InquiryFieldOption[]) : undefined,
    };
    if (parsed.key.length > 0) result.push(parsed);
  }
  return result;
}

/**
 * Resolves the value to send to the provider for a stored field value.
 * Select fields may declare a `providerValue` per option (e.g. gender
 * `male -> true`, `female -> false`); everything else passes through.
 */
export function providerValueFor(field: InquiryField, value: unknown): unknown {
  if (field.type === 'select') {
    const option = field.options?.find((item) => item.value === String(value));
    if (option && option.providerValue !== undefined) return option.providerValue;
  }
  return value;
}

function isEmpty(value: unknown): boolean {
  return (
    value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
  );
}

function normalizeValue(field: InquiryField, raw: unknown): unknown {
  if (field.type === 'boolean') {
    if (typeof raw === 'boolean') return raw;
    const text = String(raw).trim().toLowerCase();
    return text === 'true' || text === '1' || text === 'yes';
  }
  const text = toEnglishDigits(String(raw).trim()).replace(/\s+/g, '');
  switch (field.type) {
    case 'number':
      return Number(text);
    case 'nationalId':
      return text.replace(/\D/g, '');
    case 'mobile':
      return text.replace(/^\+98/, '0').replace(/\D/g, '');
    case 'phone':
      return text.replace(/\D/g, '');
    case 'card':
      return text.replace(/\D/g, '');
    case 'iban':
      return text.toUpperCase().replace(/\s/g, '');
    case 'email':
      return text.toLowerCase();
    default:
      return String(raw).trim();
  }
}

function validateField(field: InquiryField, value: unknown): string | null {
  if (field.type === 'boolean') return null;
  const text = String(value);
  switch (field.type) {
    case 'nationalId':
      return /^\d{10}$/.test(text) ? null : 'کد ملی باید ۱۰ رقم باشد.';
    case 'mobile':
      return /^09\d{9}$/.test(text) ? null : 'شماره موبایل معتبر نیست.';
    case 'phone':
      return /^\d{8,15}$/.test(text) ? null : 'شماره تلفن معتبر نیست.';
    case 'card':
      return /^\d{16}$/.test(text) ? null : 'شماره کارت باید ۱۶ رقم باشد.';
    case 'iban':
      return /^IR\d{24}$/.test(text) ? null : 'شماره شبا باید با IR و ۲۴ رقم باشد.';
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? null : 'ایمیل معتبر نیست.';
    case 'number':
      return Number.isFinite(Number(text)) ? null : 'مقدار عددی معتبر نیست.';
    case 'select':
      return field.options?.some((option) => option.value === text)
        ? null
        : 'گزینه انتخاب‌شده معتبر نیست.';
    default:
      return null;
  }
}

export function validateInquiryInput(
  fields: InquiryField[],
  raw: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const values = raw ?? {};
  const output: Record<string, unknown> = {};
  const errors: string[] = [];

  for (const field of fields) {
    const value = values[field.key];
    if (isEmpty(value)) {
      if (field.required) errors.push(`«${field.label}» الزامی است.`);
      continue;
    }
    const normalized = normalizeValue(field, value);
    const error = validateField(field, normalized);
    if (error) {
      errors.push(`${field.label}: ${error}`);
      continue;
    }
    output[field.key] = normalized;
  }

  if (errors.length > 0) {
    throw new BadRequestException({
      code: 'INVALID_INQUIRY_INPUT',
      message: errors.join(' '),
      errors,
    });
  }
  return output;
}
