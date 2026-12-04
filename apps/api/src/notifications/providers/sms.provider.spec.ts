import { ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SmsProvider } from './sms.provider';

function createProvider(config: Record<string, string | number> = {}) {
  const configService = {
    get: vi.fn((key: string, fallback?: unknown) => config[key] ?? fallback),
  };
  return new SmsProvider(configService as never);
}

function mockFetch(response: { ok?: boolean; status?: number; body: unknown }) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: response.ok ?? true,
    status: response.status ?? 200,
    text: vi
      .fn()
      .mockResolvedValue(
        typeof response.body === 'string' ? response.body : JSON.stringify(response.body),
      ),
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SmsProvider', () => {
  it('uses the Melipayamak OTP service and returns the generated code', async () => {
    const fetchMock = mockFetch({ body: { code: '42349', status: 'عملیات موفق' } });
    const provider = createProvider({ MELIPAYAMAK_OTP_TOKEN: 'otp-token' });

    const code = await provider.sendOtp('+989123456789', '123456');

    expect(code).toBe('42349');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://console.melipayamak.com/api/send/otp/otp-token',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ to: '09123456789' }),
      }),
    );
  });

  it('throws when the OTP service reports a failure', async () => {
    mockFetch({ body: { code: '3741', status: 'خطا در ارسال' } });
    const provider = createProvider({ MELIPAYAMAK_OTP_TOKEN: 'otp-token' });

    await expect(provider.sendOtp('+989123456789', '123456')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('falls back to the shared API with the locally generated code', async () => {
    const fetchMock = mockFetch({ body: { recId: '1', status: 'ok' } });
    const provider = createProvider({
      MELIPAYAMAK_SHARED_TOKEN: 'shared-token',
      MELIPAYAMAK_OTP_BODY_ID: 12345,
    });

    const code = await provider.sendOtp('+989123456789', '654321');

    expect(code).toBe('654321');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://console.melipayamak.com/api/send/shared/shared-token',
      expect.objectContaining({
        body: JSON.stringify({ bodyId: 12345, to: '09123456789', args: ['654321'] }),
      }),
    );
  });

  it('logs the code in development when no provider is configured', async () => {
    const fetchMock = mockFetch({ body: {} });
    const provider = createProvider({ NODE_ENV: 'development' });

    const code = await provider.sendOtp('+989123456789', '111111');

    expect(code).toBe('111111');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails closed in production when no provider is configured', async () => {
    mockFetch({ body: {} });
    const provider = createProvider({ NODE_ENV: 'production' });

    await expect(provider.sendOtp('+989123456789', '111111')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
