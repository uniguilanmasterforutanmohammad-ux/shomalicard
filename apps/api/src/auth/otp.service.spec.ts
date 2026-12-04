import { describe, expect, it, vi } from 'vitest';
import { hmacSha256 } from '../common/utils/crypto.util';
import { OtpService } from './otp.service';

const PEPPER = 'pepper-value';

function createService(
  overrides: {
    sendOtp?: ReturnType<typeof vi.fn>;
    baleConfigured?: boolean;
    sendOtpViaBale?: ReturnType<typeof vi.fn>;
  } = {},
) {
  const values: Record<string, number> = {
    OTP_RESEND_COOLDOWN_SECONDS: 60,
    OTP_MAX_PER_HOUR: 5,
    OTP_MAX_PER_IP_PER_HOUR: 20,
    OTP_TTL_SECONDS: 300,
    OTP_MAX_ATTEMPTS: 5,
  };

  const config = {
    getOrThrow: vi.fn((key: string) => values[key]),
    get: vi.fn((key: string, fallback?: unknown) => (key === 'OTP_PEPPER' ? PEPPER : fallback)),
  };
  const redis = {
    increment: vi.fn().mockResolvedValue(1),
    setIfAbsent: vi.fn().mockResolvedValue(true),
    delete: vi.fn().mockResolvedValue(1),
    ttl: vi.fn().mockResolvedValue(60),
  };
  const notifications = {
    sendOtp: overrides.sendOtp ?? vi.fn().mockResolvedValue('42349'),
    baleConfigured: overrides.baleConfigured ?? false,
    sendOtpViaBale: overrides.sendOtpViaBale ?? vi.fn().mockResolvedValue(undefined),
  };
  const prisma = {
    otpCode: {
      create: vi.fn().mockResolvedValue({}),
    },
  };

  return {
    service: new OtpService(
      prisma as never,
      redis as never,
      notifications as never,
      config as never,
    ),
    prisma,
    redis,
    notifications,
  };
}

describe('OtpService.request', () => {
  it('stores a hash of the code returned by the SMS provider', async () => {
    const { service, prisma, notifications } = createService();

    const challenge = await service.request('09123456789', {});

    expect(notifications.sendOtp).toHaveBeenCalledWith(
      'SMS',
      '+989123456789',
      expect.stringMatching(/^\d{6}$/),
    );
    const data = prisma.otpCode.create.mock.calls[0][0].data;
    expect(data.id).toBe(challenge.challengeId);
    expect(data.codeHash).toBe(hmacSha256(`${challenge.challengeId}:42349`, PEPPER));
    expect(challenge.delivery).toBe('SMS');
  });

  it('clears the cooldown and persists nothing when delivery fails', async () => {
    const sendOtp = vi.fn().mockRejectedValue(new Error('provider down'));
    const { service, prisma, redis } = createService({ sendOtp });

    await expect(service.request('09123456789', {})).rejects.toThrow('provider down');

    expect(prisma.otpCode.create).not.toHaveBeenCalled();
    expect(redis.delete).toHaveBeenCalledWith('otp:cooldown:SMS:+989123456789:auto');
  });

  it('sends via Bale first when configured', async () => {
    const sendOtpViaBale = vi.fn().mockResolvedValue(undefined);
    const { service, prisma, notifications } = createService({
      baleConfigured: true,
      sendOtpViaBale,
    });

    const challenge = await service.request('09123456789', {});

    expect(sendOtpViaBale).toHaveBeenCalledWith('+989123456789', expect.stringMatching(/^\d{6}$/));
    expect(notifications.sendOtp).not.toHaveBeenCalled();
    expect(challenge.delivery).toBe('BALE');
    const deliveredCode = sendOtpViaBale.mock.calls[0][1];
    const data = prisma.otpCode.create.mock.calls[0][0].data;
    expect(data.codeHash).toBe(hmacSha256(`${challenge.challengeId}:${deliveredCode}`, PEPPER));
  });

  it('falls back to SMS when Bale delivery fails', async () => {
    const { service } = createService({
      baleConfigured: true,
      sendOtpViaBale: vi.fn().mockRejectedValue(new Error('not on bale')),
    });

    const challenge = await service.request('09123456789', {});

    expect(challenge.delivery).toBe('SMS');
  });
});
