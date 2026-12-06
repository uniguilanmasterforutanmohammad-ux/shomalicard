'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { BoostOptions } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { ArrowRight, Trophy } from 'lucide-react';
import { CurrencyToggle, Money } from '@/components/ui/currency-toggle';
import { PaymentMethods, type PaymentMethod } from '@/components/payment-methods';

const TYPE_LABELS = {
  LADDER: 'نردبان',
  TOP_POSITION: 'صدر جایگاه',
} as const;

export default function BoostBusinessPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const session = useSession();
  const [options, setOptions] = useState<BoostOptions | null>(null);
  const [days, setDays] = useState(7);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [wallet, setWallet] = useState<{ balanceToman: number; enabled: boolean } | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('wallet');

  useEffect(() => {
    if (session.status !== 'ready' || !id) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') {
      setNotice('پرداخت با موفقیت انجام شد و افزایش بازدید فعال شد.');
    } else if (params.get('payment') === 'failed') {
      setError(params.get('message') ?? 'پرداخت ناموفق بود یا لغو شد.');
    }
    void load();
  }, [session.status, id]);

  async function load() {
    try {
      const [data, walletData] = await Promise.all([api.boostOptions(id), api.walletOverview()]);
      setOptions(data);
      setWallet({
        balanceToman: walletData.balanceToman,
        enabled: walletData.settings.enabled,
      });
      setDays((current) => Math.min(Math.max(current, 1), data.settings.top.maxDays));
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }

  async function purchase(type: 'LADDER' | 'TOP_POSITION') {
    setBusy(type);
    setError(null);
    setNotice(null);
    try {
      const result = await api.purchaseBoost(
        id,
        type,
        type === 'TOP_POSITION' ? days : undefined,
        method === 'wallet',
      );
      if (!result.applied) {
        window.location.assign(result.gatewayUrl);
        return;
      }
      setNotice(`«${TYPE_LABELS[type]}» با موفقیت فعال شد.`);
      await load();
    } catch (purchaseError) {
      setError(messageOf(purchaseError));
    } finally {
      setBusy(null);
    }
  }

  if (session.status === 'loading') {
    return <Loading />;
  }
  if (session.status === 'error') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">دسترسی ممکن نیست</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link href="/auth" className="text-sm font-bold text-brand">
          ورود به حساب
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold">افزایش بازدید</h1>
          <CurrencyToggle size="sm" />
        </div>
        {options ? (
          <p className="text-sm text-muted-foreground">
            کسب‌وکار «{options.business.name}»
            {options.business.city ? ` · ${options.business.city.name}` : ''}
            {options.business.category ? ` · ${options.business.category.name}` : ''}
          </p>
        ) : null}
      </header>

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      {!options ? (
        <Loading />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card-surface space-y-3 p-5">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-full bg-brand/10 text-brand">
                  ↑
                </span>
                <h2 className="text-lg font-bold">نردبان</h2>
              </div>
              <p className="text-sm leading-7 text-muted-foreground">
                کارت ویزیت و بیولینک این کسب‌وکار در بالای فهرست جدیدترین‌ها قرار می‌گیرد؛ مانند
                زمانی که تازه ثبت شده باشد.
              </p>
              <p className="text-sm">مدت: {faNumber(options.settings.ladder.durationDays)} روز</p>
              <p className="text-lg font-extrabold text-brand">
                <Money amount={options.settings.ladder.priceToman} />
              </p>
              <PaymentMethods
                amountToman={options.settings.ladder.priceToman}
                walletBalance={wallet?.balanceToman ?? 0}
                walletEnabled={wallet?.enabled ?? false}
                value={method}
                onChange={setMethod}
              />
              <button
                type="button"
                onClick={() => purchase('LADDER')}
                disabled={busy !== null}
                className="focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                {busy === 'LADDER' ? 'در حال خرید…' : 'خرید نردبان'}
              </button>
            </section>

            <section className="card-surface space-y-3 p-5">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-full bg-warning/10 text-warning">
                  <Trophy className="size-4" aria-hidden />
                </span>
                <h2 className="text-lg font-bold">صدر جایگاه</h2>
              </div>
              <p className="text-sm leading-7 text-muted-foreground">
                وقتی کاربران شهر و دسته‌بندی این کسب‌وکار را فیلتر کنند، این کسب‌وکار در بالاترین
                جایگاه نتایج نمایش داده می‌شود.
              </p>
              <label className="block text-sm">
                مدت نمایش (روز)
                <input
                  type="number"
                  min={1}
                  max={options.settings.top.maxDays}
                  value={days}
                  onChange={(event) => setDays(Number(event.target.value) || 1)}
                  className="focus-ring mt-1 w-full rounded-field border-line-field border-input bg-field shadow-field px-3 py-2 text-sm outline-none"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                حداکثر {faNumber(options.settings.top.maxDays)} روز · هر روز{' '}
                <Money amount={options.settings.top.pricePerDayToman} />
              </p>
              <p className="text-lg font-extrabold text-brand">
                <Money amount={options.settings.top.pricePerDayToman * days} />
              </p>
              <PaymentMethods
                amountToman={options.settings.top.pricePerDayToman * days}
                walletBalance={wallet?.balanceToman ?? 0}
                walletEnabled={wallet?.enabled ?? false}
                value={method}
                onChange={setMethod}
              />
              <button
                type="button"
                onClick={() => purchase('TOP_POSITION')}
                disabled={busy !== null}
                className="focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                {busy === 'TOP_POSITION' ? 'در حال خرید…' : 'خرید صدر جایگاه'}
              </button>
            </section>
          </div>

          <section className="card-surface space-y-3 p-5">
            <h2 className="text-lg font-bold">افزایش‌های فعال</h2>
            {options.active.length === 0 ? (
              <p className="rounded-xl bg-secondary px-4 py-6 text-center text-sm text-muted-foreground">
                در حال حاضر افزایش بازدید فعالی ندارید.
              </p>
            ) : (
              <ul className="space-y-2">
                {options.active.map((boost) => (
                  <li
                    key={boost.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary px-4 py-3 text-sm"
                  >
                    <span className="font-bold">{TYPE_LABELS[boost.type]}</span>
                    <span className="text-muted-foreground">
                      تا {new Date(boost.endsAt).toLocaleDateString('fa-IR')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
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
