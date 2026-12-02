import { describe, expect, it } from 'vitest';
import { hmacSha256, randomDigits, safeEqualHex, sha256 } from './crypto.util';

describe('crypto utilities', () => {
  it('hashes deterministically', () => {
    expect(sha256('hello')).toBe(sha256('hello'));
    expect(sha256('hello')).not.toBe(sha256('hello!'));
  });

  it('produces verifiable HMAC signatures', () => {
    const signature = hmacSha256('challenge:123456', 'pepper');
    expect(safeEqualHex(signature, hmacSha256('challenge:123456', 'pepper'))).toBe(true);
    expect(safeEqualHex(signature, hmacSha256('challenge:123457', 'pepper'))).toBe(false);
  });

  it('rejects malformed hex values safely', () => {
    expect(safeEqualHex('abcd', 'ab')).toBe(false);
  });

  it('generates numeric codes of the requested length', () => {
    const code = randomDigits(6);
    expect(code).toMatch(/^\d{6}$/);
  });
});
