import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { normalizePhone, parseIdentifier, toIranLocalPhone } from './identifier';

describe('normalizePhone', () => {
  it.each([
    ['09123456789', '+989123456789'],
    ['+989123456789', '+989123456789'],
    ['00989123456789', '+989123456789'],
    ['989123456789', '+989123456789'],
    ['912 345 6789', '+989123456789'],
    ['0912-345-6789', '+989123456789'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(['12345', '08123456789', '+15551234567', 'abc'])('rejects %s', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe('parseIdentifier', () => {
  it('detects and normalizes phone numbers', () => {
    expect(parseIdentifier('09123456789')).toEqual({ channel: 'SMS', value: '+989123456789' });
  });

  it('detects and lowercases emails', () => {
    expect(parseIdentifier('  User@Example.COM ')).toEqual({
      channel: 'EMAIL',
      value: 'user@example.com',
    });
  });

  it('rejects invalid identifiers with a stable code', () => {
    expect(() => parseIdentifier('not-an-identifier')).toThrow(BadRequestException);
  });
});

describe('toIranLocalPhone', () => {
  it('converts E.164 back to the local 09 format', () => {
    expect(toIranLocalPhone('+989123456789')).toBe('09123456789');
  });
});
