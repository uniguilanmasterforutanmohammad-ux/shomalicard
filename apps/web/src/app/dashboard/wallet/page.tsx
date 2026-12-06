'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, ArrowDownLeft, Wallet as WalletIcon } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { formatToman } from '@/lib/utils';
import type { WalletOverview, WalletTransaction, WalletTransactionType } from '@/lib/types';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

const TX_TYPE_LABELS: Record<WalletTransactionType, string> = {
  TOPUP: 'شارژ کیف پول',
  PAYMENT: 'پرداخت',
  REFUND: 'بازگشت وجه',
  ADJUSTMENT: 'اصلاح موجودی',
};

export default function WalletPage() {
  const session = useSession();
  const [overview, setOverview] = useState<WalletOverview | null>(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setOverview(await api.walletOverview());
      setError(null);
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }

  useEffect(() => {
    if (session.status !== 'ready') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') {
      setNotice('کیف پول شما با موفقیت شارژ شد.');
    } else if (params.get('payment') === 'failed') {
      setError(params.get('message') ?? 'شارژ کیف پول ناموفق بود یا لغو شد.');
    }
    void load();
  }, [session.status]);

  async function topup(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      setError('مبلغ شارژ را به‌درستی وارد کنید.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.walletTopup(value);
      if (!result.applied) {
        window.location.assign(result.gatewayUrl);
        return;
      }
      setAmount('');
      setNotice('کیف پول شما شارژ شد.');
      await load();
    } catch (topupError) {
      setError(messageOf(topupError));
    } finally {
      setBusy(false);
    }
  }

  if (session.status === 'loading') {
    return (
      <div className="card-surface grid min-h-48 place-items-center p-8 text-sm text-muted-foreground">
        در حال بارگذاری…
      </div>
    );
  }

  if (session.status === 'error') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">برای مشاهده کیف پول وارد شوید</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link
          href="/auth"
          className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
        >
          ورود به حساب
        </Link>
      </div>
    );
  }

  const settings = overview?.settings;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
        </Link>
        <h1 className="text-2xl font-extrabold">کیف پول</h1>
        <p className="text-sm text-muted-foreground">
          موجودی خود را شارژ کنید و پرداخت‌های سایت را سریع‌تر انجام دهید.
        </p>
      </header>

      {notice ? <Alert variant="success" title={notice} /> : null}
      {error ? (
        <Alert variant="destructive" title="عملیات ناموفق بود">
          {error}
        </Alert>
      ) : null}

      {!overview ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-40 rounded-surface" />
          <Skeleton className="h-40 rounded-surface" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-3 p-6">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <WalletIcon className="size-4" aria-hidden />
                موجودی فعلی
              </div>
              <p className="text-3xl font-black tracking-tight">
                {formatToman(overview.balanceToman)}
                <span className="ms-1 text-sm font-medium text-muted-foreground">تومان</span>
              </p>
              {settings ? (
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary">
                    حداقل واریز: {formatToman(settings.minTopupToman)}
                  </Badge>
                  <Badge variant="secondary">
                    حداکثر موجودی: {formatToman(settings.maxBalanceToman)}
                  </Badge>
                </div>
              ) : null}
            </Card>

            <Card className="space-y-3 p-6">
              <h2 className="text-lg font-bold">شارژ کیف پول</h2>
              {settings && !settings.enabled ? (
                <Alert variant="warning" title="کیف پول موقتاً غیرفعال است" />
              ) : (
                <form onSubmit={topup} className="space-y-3">
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={settings?.minTopupToman ?? 1}
                    placeholder="مبلغ به تومان"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    endAddon={<span className="text-xs text-muted-foreground">تومان</span>}
                  />
                  <Button type="submit" disabled={busy} className="w-full">
                    {busy ? 'در حال انتقال به درگاه…' : 'شارژ کیف پول'}
                  </Button>
                  {settings ? (
                    <p className="text-xs text-muted-foreground">
                      مبلغ واریز باید بین {formatToman(settings.minTopupToman)} و{' '}
                      {formatToman(settings.maxBalanceToman)} تومان باشد.
                    </p>
                  ) : null}
                </form>
              )}
            </Card>
          </div>

          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">تراکنش‌های کیف پول</h2>
              <Link
                href="/dashboard/invoices"
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                مشاهده فاکتورها
              </Link>
            </div>
            {overview.transactions.length === 0 ? (
              <EmptyState
                title="هنوز تراکنشی ثبت نشده"
                description="پس از شارژ یا پرداخت با کیف پول، تراکنش‌ها اینجا نمایش داده می‌شوند."
              />
            ) : (
              <ul className="divide-y divide-border">
                {overview.transactions.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function TransactionRow({ tx }: { tx: WalletTransaction }) {
  const credit = tx.amountToman >= 0;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex items-center gap-3">
        <span
          className={
            credit
              ? 'grid size-9 place-items-center rounded-full bg-success/10 text-success'
              : 'grid size-9 place-items-center rounded-full bg-destructive/10 text-destructive'
          }
        >
          {credit ? (
            <ArrowDownLeft className="size-4" aria-hidden />
          ) : (
            <ArrowUpRight className="size-4" aria-hidden />
          )}
        </span>
        <div>
          <p className="text-sm font-bold">{TX_TYPE_LABELS[tx.type]}</p>
          <p className="text-xs text-muted-foreground">
            {tx.description ? `${tx.description} · ` : ''}
            {new Date(tx.createdAt).toLocaleString('fa-IR')}
          </p>
        </div>
      </div>
      <div className="text-end">
        <p
          className={
            credit ? 'text-sm font-bold text-success' : 'text-sm font-bold text-destructive'
          }
        >
          {credit ? '+' : '−'}
          {formatToman(Math.abs(tx.amountToman))}
        </p>
        <p className="text-xs text-muted-foreground">مانده: {formatToman(tx.balanceAfterToman)}</p>
      </div>
    </li>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'عملیات ناموفق بود.';
}
