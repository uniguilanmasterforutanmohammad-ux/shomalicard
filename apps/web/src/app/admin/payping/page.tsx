'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, RefreshCw, TriangleAlert } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { PaypingPlanSync, PaypingStatus, PaypingSyncResult } from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function AdminPaypingPage() {
  const session = useSession();
  const [status, setStatus] = useState<PaypingStatus | null>(null);
  const [result, setResult] = useState<PaypingSyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void load();
  }, [session]);

  async function load() {
    try {
      setStatus(await api.adminPaypingStatus());
      setError(null);
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }

  async function syncAll() {
    setSyncingAll(true);
    setError(null);
    setResult(null);
    try {
      const response = await api.adminPaypingSync();
      setResult(response);
      await load();
    } catch (syncError) {
      setError(messageOf(syncError));
    } finally {
      setSyncingAll(false);
    }
  }

  async function syncPlan(planId: string) {
    setSyncingId(planId);
    setError(null);
    setResult(null);
    try {
      const response = await api.adminPaypingSyncPlan(planId);
      setResult(response);
      await load();
    } catch (syncError) {
      setError(messageOf(syncError));
    } finally {
      setSyncingId(null);
    }
  }

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">همگام‌سازی پی‌پینگ</h1>
        <p className="text-sm text-muted-foreground">
          طرح‌های پرداختی سایت را به‌عنوان محصول در پی‌پینگ بسازید یا به‌روزرسانی کنید.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive" title="عملیات ناموفق بود">
          {error}
        </Alert>
      ) : null}

      {status && !status.configured ? (
        <Alert variant="warning" title="توکن پی‌پینگ تنظیم نشده است">
          برای فعال‌شدن پرداخت و ساخت محصول، مقدار <span dir="ltr">PAYPING_TOKEN</span> را در فایل
          محیطی سرور قرار دهید.
        </Alert>
      ) : null}

      {result ? (
        <Alert
          variant={result.failed > 0 ? 'warning' : 'success'}
          title={result.failed > 0 ? 'همگام‌سازی با چند خطا انجام شد' : 'همگام‌سازی کامل شد'}
        >
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span>ساخته‌شده: {faNumber(result.created)}</span>
            <span>به‌روزرسانی‌شده: {faNumber(result.updated)}</span>
            <span>ردشده: {faNumber(result.skipped)}</span>
            <span>ناموفق: {faNumber(result.failed)}</span>
          </span>
        </Alert>
      ) : null}

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-bold">محصولات پی‌پینگ</h2>
          <p className="text-sm text-muted-foreground">
            هر طرح پرداختی یک محصول مالی در پی‌پینگ دارد؛ با تغییر قیمت یا نام طرح، دکمه‌ی
            همگام‌سازی را بزنید.
          </p>
        </div>
        <Button
          onClick={syncAll}
          disabled={syncingAll || !status?.configured}
          className="shrink-0"
        >
          <RefreshCw className={syncingAll ? 'animate-spin' : undefined} aria-hidden />
          {syncingAll ? 'در حال همگام‌سازی…' : 'همگام‌سازی همه طرح‌ها'}
        </Button>
      </Card>

      {status === null ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-surface" />
          <Skeleton className="h-24 rounded-surface" />
        </div>
      ) : status.plans.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          هنوز طرحی ساخته نشده است. ابتدا از بخش «طرح‌ها و محدودیت‌ها» یک طرح بسازید.
        </Card>
      ) : (
        <div className="space-y-3">
          {status.plans.map((plan) => (
            <PlanRow
              key={plan.id}
              plan={plan}
              syncing={syncingId === plan.id}
              disabled={!status.configured || syncingAll || syncingId !== null}
              onSync={() => syncPlan(plan.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PlanRow({
  plan,
  syncing,
  disabled,
  onSync,
}: {
  plan: PaypingPlanSync;
  syncing: boolean;
  disabled: boolean;
  onSync: () => void;
}) {
  const free = plan.priceToman <= 0;
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold">{plan.name}</h3>
          <Badge className="rounded-full bg-secondary px-2 py-0.5" dir="ltr">
            {plan.code}
          </Badge>
          <SyncBadge plan={plan} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>{formatToman(plan.priceToman)}</span>
          {plan.paypingProductCode ? (
            <span>
              کد محصول: <span dir="ltr">{plan.paypingProductCode}</span>
            </span>
          ) : null}
          {plan.paypingSyncedAt ? (
            <span>
              آخرین همگام‌سازی:{' '}
              {new Date(plan.paypingSyncedAt).toLocaleDateString('fa-IR')}
            </span>
          ) : null}
        </div>
      </div>
      <Button
        variant="outline"
        onClick={onSync}
        disabled={disabled || free}
        className="shrink-0"
      >
        <RefreshCw className={syncing ? 'animate-spin' : undefined} aria-hidden />
        {syncing ? 'در حال همگام‌سازی…' : free ? 'طرح رایگان' : 'همگام‌سازی'}
      </Button>
    </Card>
  );
}

function SyncBadge({ plan }: { plan: PaypingPlanSync }) {
  if (plan.priceToman <= 0) {
    return <Badge className="rounded-full bg-secondary px-2 py-0.5">رایگان</Badge>;
  }
  if (plan.needsSync) {
    return (
      <Badge
        variant="warning"
        className="gap-1 rounded-full bg-warning/10 px-2 py-0.5"
      >
        <TriangleAlert className="size-3.5" aria-hidden />
        نیازمند همگام‌سازی
      </Badge>
    );
  }
  return (
    <Badge variant="success" className="gap-1 rounded-full bg-success/10 px-2 py-0.5">
      <CheckCircle2 className="size-3.5" aria-hidden />
      همگام
    </Badge>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'عملیات ناموفق بود.';
}

function Loading() {
  return (
    <div className="card-surface grid min-h-48 place-items-center p-8 text-sm text-muted-foreground">
      در حال بارگذاری…
    </div>
  );
}

function LoginRequired({ message }: { message: string }) {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">برای مدیریت وارد شوید</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link
        href="/auth"
        className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
      >
        ورود به حساب
      </Link>
    </div>
  );
}

function Forbidden() {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">دسترسی مدیر لازم است</h1>
      <p className="text-sm text-muted-foreground">این بخش فقط برای مدیران پلتفرم در دسترس است.</p>
      <Link
        href="/dashboard"
        className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
      >
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
