'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Mail, Smartphone } from 'lucide-react';
import { api, ApiError, setAccessToken } from '@/lib/api';
import type { OtpChallenge } from '@/lib/types';
import { setSessionUser, useSession } from '@/lib/use-session';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { cn, fa } from '@/lib/utils';

type Mode = 'phone' | 'email';
type Step = 'identifier' | 'code';

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_IDENTIFIER: 'شماره موبایل یا ایمیل معتبر نیست.',
  BAD_REQUEST: 'اطلاعات واردشده معتبر نیست.',
  OTP_COOLDOWN: 'کمی صبر کنید و دوباره تلاش کنید.',
  OTP_RATE_LIMITED: 'تعداد درخواست‌ها زیاد است. بعداً تلاش کنید.',
  OTP_IP_RATE_LIMITED: 'تعداد درخواست‌ها از این شبکه زیاد است. بعداً تلاش کنید.',
  OTP_INVALID: 'کد وارد شده صحیح نیست.',
  OTP_INVALID_OR_EXPIRED: 'کد منقضی شده یا معتبر نیست.',
  OTP_ATTEMPTS_EXCEEDED: 'تعداد تلاش‌ها بیش از حد مجاز است. کد جدید بگیرید.',
  OTP_ALREADY_USED: 'این کد قبلاً استفاده شده است.',
  SMS_PROVIDER_NOT_CONFIGURED: 'سرویس پیامک هنوز پیکربندی نشده است.',
  EMAIL_PROVIDER_NOT_CONFIGURED: 'سرویس ایمیل هنوز پیکربندی نشده است.',
  SMS_SEND_FAILED: 'ارسال پیامک ناموفق بود. دوباره تلاش کنید.',
  EMAIL_SEND_FAILED: 'ارسال ایمیل ناموفق بود. دوباره تلاش کنید.',
  BALE_SEND_FAILED: 'ارسال کد از طریق بله ناموفق بود. با پیامک دوباره تلاش کنید.',
  BALE_NOT_CONFIGURED: 'ارسال از طریق بله در دسترس نیست. با پیامک دوباره تلاش کنید.',
};

function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    return ERROR_MESSAGES[error.code ?? ''] ?? error.message;
  }
  return 'خطای غیرمنتظره‌ای رخ داد. دوباره تلاش کنید.';
}

export function AuthForm() {
  const router = useRouter();
  const session = useSession();
  const [mode, setMode] = useState<Mode>('phone');
  const [step, setStep] = useState<Step>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (session.status === 'ready') router.replace('/dashboard');
  }, [session.status, router]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function requestCode(via: 'auto' | 'sms' = 'auto', event?: FormEvent) {
    event?.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const result = await api.requestOtp(identifier.trim(), via);
      setChallenge(result);
      setStep('code');
      setCode('');
      setResendIn(result.resendAfterSeconds);
      setNotice(
        result.delivery === 'BALE'
          ? 'کد تأیید از طریق پیام‌رسان بله ارسال شد.'
          : result.delivery === 'SMS'
            ? 'کد تأیید به شماره موبایل شما پیامک شد.'
            : 'کد تأیید به ایمیل شما ارسال شد.',
      );
    } catch (requestError) {
      setError(messageFor(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    if (!challenge) return;
    setError(null);
    setSubmitting(true);
    try {
      const result = await api.verifyOtp(challenge.challengeId, code);
      setAccessToken(result.accessToken);
      setSessionUser(result.user);
      router.replace('/dashboard');
    } catch (verifyError) {
      setError(messageFor(verifyError));
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setStep('identifier');
    setChallenge(null);
    setError(null);
    setNotice(null);
  }

  return (
    <Card className="w-full max-w-md p-6 sm:p-8">
      <div className="mb-6 space-y-1 text-center">
        <h1 className="text-2xl font-bold">ورود یا ساخت حساب</h1>
        <p className="text-sm text-muted-foreground">با شماره موبایل یا ایمیل، بدون رمز عبور.</p>
      </div>

      {step === 'identifier' ? (
        <>
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-control bg-secondary p-1">
            {(['phone', 'email'] as const).map((option) => {
              const Icon = option === 'phone' ? Smartphone : Mail;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => switchMode(option)}
                  aria-pressed={mode === option}
                  className={cn(
                    'focus-ring inline-flex min-h-10 items-center justify-center gap-1.5 rounded-field px-3 py-2 text-sm font-semibold transition-colors duration-(--motion) ease-motion',
                    mode === option
                      ? 'bg-card text-foreground shadow-surface'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {option === 'phone' ? 'شماره موبایل' : 'ایمیل'}
                </button>
              );
            })}
          </div>

          <form onSubmit={(event) => requestCode('auto', event)} className="space-y-4">
            <Field label={mode === 'phone' ? 'شماره موبایل' : 'ایمیل'} htmlFor="identifier">
              <Input
                id="identifier"
                dir="ltr"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
                autoFocus
                inputMode={mode === 'phone' ? 'tel' : 'email'}
                autoComplete={mode === 'phone' ? 'tel' : 'email'}
                placeholder={mode === 'phone' ? '09123456789' : 'you@example.com'}
              />
            </Field>

            {error ? <Alert variant="destructive" title={error} /> : null}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={submitting || identifier.trim().length < 3}
            >
              {submitting ? 'در حال ارسال…' : 'دریافت کد تأیید'}
            </Button>
          </form>
        </>
      ) : (
        <form onSubmit={verifyCode} className="space-y-4">
          <div className="rounded-control bg-secondary px-4 py-3 text-sm">
            <span className="text-muted-foreground">کد ارسال‌شده به </span>
            <span dir="ltr" className="font-bold">
              {identifier}
            </span>
          </div>

          <Field label="کد تأیید" htmlFor="otp">
            <Input
              id="otp"
              dir="ltr"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              placeholder="-----"
              className="h-14 text-center text-2xl font-bold tracking-[0.5em]"
            />
          </Field>

          {notice ? <Alert variant="success" title={notice} /> : null}
          {error ? <Alert variant="destructive" title={error} /> : null}

          {challenge?.delivery === 'BALE' ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              onClick={() => requestCode('sms')}
              disabled={submitting}
            >
              <Smartphone className="size-4" aria-hidden />
              ارسال با پیامک
            </Button>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitting || code.length < 4}
          >
            {submitting ? 'در حال بررسی…' : 'ورود به حساب'}
            <ArrowLeft className="size-4" aria-hidden />
          </Button>

          <div className="flex items-center justify-between text-sm">
            <Button
              variant="link"
              className="h-auto px-0 text-muted-foreground hover:text-foreground"
              onClick={() => {
                setStep('identifier');
                setChallenge(null);
                setError(null);
                setNotice(null);
              }}
            >
              ویرایش {mode === 'phone' ? 'شماره' : 'ایمیل'}
            </Button>
            <Button
              variant="link"
              className="h-auto px-0 text-brand"
              onClick={() => requestCode('auto')}
              disabled={resendIn > 0 || submitting}
            >
              {resendIn > 0 ? `ارسال مجدد تا ${fa(resendIn)} ثانیه` : 'ارسال مجدد کد'}
            </Button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-xs leading-6 text-muted-foreground">
        با ورود، شرایط استفاده و سیاست حریم خصوصی شمالی‌کارد را می‌پذیرید.
      </p>
    </Card>
  );
}
