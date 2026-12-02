'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { BoostSettings } from '@/lib/types';
import { ArrowRight } from 'lucide-react';

export default function AdminBoostsPage() {
  const session = useSession();
  const [settings, setSettings] = useState<BoostSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    api
      .adminBoostSettings()
      .then(setSettings)
      .catch((loadError: unknown) => setError(messageOf(loadError)));
  }, [session]);

  async function save() {
    if (!settings) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setSettings(await api.updateAdminBoostSettings(settings));
      setNotice('تنظیمات افزایش بازدید ذخیره شد.');
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setBusy(false);
    }
  }

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'error') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">برای مدیریت وارد شوید</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link href="/auth" className="text-sm font-bold text-brand">
          ورود به حساب
        </Link>
      </div>
    );
  }
  if (session.user.role !== 'ADMIN') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">دسترسی مدیر لازم است</h1>
        <Link href="/dashboard" className="text-sm font-bold text-brand">
          بازگشت به داشبورد
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">افزایش بازدید</h1>
        <p className="text-sm text-muted-foreground">
          قیمت و مدت نردبان و صدر جایگاه را تعیین کنید. این مقادیر بلافاصله در پنل کاربر اعمال
          می‌شود.
        </p>
      </header>

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      {!settings ? (
        <Loading />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card-surface space-y-3 p-5">
            <h2 className="text-lg font-bold">نردبان</h2>
            <NumberField
              label="قیمت (تومان)"
              value={settings.ladder.priceToman}
              onChange={(value) =>
                setSettings({ ...settings, ladder: { ...settings.ladder, priceToman: value } })
              }
            />
            <NumberField
              label="مدت (روز)"
              value={settings.ladder.durationDays}
              onChange={(value) =>
                setSettings({ ...settings, ladder: { ...settings.ladder, durationDays: value } })
              }
            />
          </section>

          <section className="card-surface space-y-3 p-5">
            <h2 className="text-lg font-bold">صدر جایگاه</h2>
            <NumberField
              label="قیمت هر روز (تومان)"
              value={settings.top.pricePerDayToman}
              onChange={(value) =>
                setSettings({ ...settings, top: { ...settings.top, pricePerDayToman: value } })
              }
            />
            <NumberField
              label="حداکثر تعداد روز"
              value={settings.top.maxDays}
              onChange={(value) =>
                setSettings({ ...settings, top: { ...settings.top, maxDays: value } })
              }
            />
          </section>

          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? 'در حال ذخیره…' : 'ذخیره تنظیمات'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-sm">
      {label}
      <input
        type="number"
        min={0}
        value={value}
        onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))}
        className="focus-ring mt-1 w-full rounded-field border-line-field border-input bg-field shadow-field px-3 py-2 text-sm outline-none"
      />
    </label>
  );
}

function Notice({ tone, children }: { tone: 'success' | 'error'; children: React.ReactNode }) {
  const classes =
    tone === 'success'
      ? 'border-success/30 bg-success/10 text-success'
      : 'border-destructive/30 bg-destructive/10 text-destructive';
  return <div className={`rounded-xl border px-4 py-3 text-sm ${classes}`}>{children}</div>;
}

function Loading() {
  return (
    <div className="card-surface grid min-h-48 place-items-center p-8 text-sm text-muted-foreground">
      در حال بارگذاری…
    </div>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'عملیات ناموفق بود.';
}
