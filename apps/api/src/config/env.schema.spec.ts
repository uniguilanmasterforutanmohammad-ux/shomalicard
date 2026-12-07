import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.schema';

const baseEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
};

describe('validateEnv production guards', () => {
  it('rejects production without secure cookies', () => {
    expect(() => validateEnv({ ...baseEnv, NODE_ENV: 'production' })).toThrow(/COOKIE_SECURE/);
  });

  it('rejects production without a dedicated OTP pepper', () => {
    expect(() =>
      validateEnv({ ...baseEnv, NODE_ENV: 'production', COOKIE_SECURE: 'true' }),
    ).toThrow(/OTP_PEPPER/);
  });

  it('accepts production when both guards are satisfied', () => {
    const env = validateEnv({
      ...baseEnv,
      NODE_ENV: 'production',
      COOKIE_SECURE: 'true',
      OTP_PEPPER: 'dedicated-pepper',
    });
    expect(env.NODE_ENV).toBe('production');
  });

  it('keeps development defaults', () => {
    const env = validateEnv({ ...baseEnv, NODE_ENV: 'development' });
    expect(env.COOKIE_SECURE).toBe('false');
  });
});
