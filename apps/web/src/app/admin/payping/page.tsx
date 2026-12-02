'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Rocket,
  TriangleAlert,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type {
  PaypingCatalogItem,
  PaypingStatus,
  PaypingSyncResult,
  PlanInterval,
} from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const INTERVAL_ORDER: PlanInterval[] = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'YEARLY', 'PAYG'];

export default function AdminPaypingPage() {
  const session = useSession();
  const [status, setStatus] = useState<PaypingStatus | null>(null);
  const [result, setResult] = useState<PaypingSyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncingKey, setSyncingKey] = useState<string | null>(null);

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

  async function runSync(key: string, action: () => Promise<PaypingSyncResult>) {
    setSyncingKey(key);
    setError(null);
    setResult(null);
    try {
      setResult(await action());
      await load();
    } catch (syncError) {
      setError(messageOf(syncError));
    } finally {
      setSyncingKey(null);
    }
  }

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  const planItems = status?.items.filter((item) => item.kind === 'PLAN') ?? [];
  const boostItems = status?.items.filter((item) => item.kind === 'BOOST') ?? [];
  const planGroups = groupByPlan(planItems);

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">همگام‌سازی پی‌پینگ</h1>
        <p className="text-sm text-muted-foreground">
          محصولات مالی پی‌پینگ برای هر دوره‌ی طرح‌ها (یک‌ماهه، سه‌ماهه، شش‌ماهه و یک‌ساله) و
          بسته‌های افزایش بازدید ساخته یا به‌روزرسانی می‌شوند.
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
          {result.failed > 0 ? (
            <ul className="mt-2 space-y-1 text-xs">
              {result.items
                .filter((item) => item.action === 'failed')
                .map((item) => (
                  <li key={item.key}>
                    {item.title}: {item.message ?? 'خطای نامشخص'}
                  </li>
                ))}
            </ul>
          ) : null}
        </Alert>
      ) : null}

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-bold">همگام‌سازی کامل</h2>
          <p className="text-sm text-muted-foreground">
            همه‌ی دوره‌های طرح‌ها و بسته‌های افزایش بازدید یک‌جا ساخته یا به‌روزرسانی می‌شوند.
          </p>
        </div>
        <Button
          onClick={() => runSync('all', () => api.adminPaypingSync())}
          disabled={syncingKey !== null || !status?.configured}
          className="shrink-0"
        >
          <RefreshCw className={syncingKey === 'all' ? 'animate-spin' : undefined} aria-hidden />
          {syncingKey === 'all' ? 'در حال همگام‌سازی…' : 'همگام‌سازی همه محصولات'}
        </Button>
      </Card>

      {status === null ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-surface" />
          <Skeleton className="h-24 rounded-surface" />
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CreditCard className="size-5 text-brand" aria-hidden />
              <h2 className="text-lg font-bold">محصولات طرح‌ها</h2>
            </div>
            {planGroups.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                هنوز طرح فعالی وجود ندارد. ابتدا از بخش «طرح‌ها و محدودیت‌ها» یک طرح بسازید.
              </Card>
            ) : (
              planGroups.map((group) => (
                <Card key={group.planId} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold">{group.planName}</h3>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        runSync(`plan:${group.planId}`, () =>
                          api.adminPaypingSyncPlan(group.planId),
                        )
                      }
                      disabled={syncingKey !== null || !status.configured}
                    >
                      <RefreshCw
                        className={
                          syncingKey === `plan:${group.planId}` ? 'animate-spin' : undefined
                        }
                        aria-hidden
                      />
                      {syncingKey === `plan:${group.planId}`
                        ? 'در حال همگام‌سازی…'
                        : 'همگام‌سازی طرح'}
                    </Button>
                  </div>
                  <ul className="divide-y divide-border">
                    {group.items.map((item) => (
                      <CatalogRow key={item.key} item={item} />
                    ))}
                  </ul>
                </Card>
              ))
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Rocket className="size-5 text-brand" aria-hidden />
                <h2 className="text-lg font-bold">محصولات افزایش بازدید</h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => runSync('boosts', () => api.adminPaypingSyncBoosts())}
                disabled={syncingKey !== null || !status.configured}
              >
                <RefreshCw
                  className={syncingKey === 'boosts' ? 'animate-spin' : undefined}
                  aria-hidden
                />
                {syncingKey === 'boosts' ? 'در حال همگام‌سازی…' : 'همگام‌سازی افزایش بازدید'}
              </Button>
            </div>
            <Card className="p-5">
              {boostItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">بسته‌ای برای همگام‌سازی نیست.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {boostItems.map((item) => (
                    <CatalogRow key={item.key} item={item} />
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

function CatalogRow({ item }: { item: PaypingCatalogItem }) {
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{item.title}</span>
          <SyncBadge item={item} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>{formatToman(item.amountToman)}</span>
          {item.productCode ? (
            <span>
              کد محصول: <span dir="ltr">{item.productCode}</span>
            </span>
          ) : null}
          {item.syncedAt ? (
            <span>آخرین همگام‌سازی: {new Date(item.syncedAt).toLocaleDateString('fa-IR')}</span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function SyncBadge({ item }: { item: PaypingCatalogItem }) {
  if (item.skipReason) {
    return <Badge className="rounded-full bg-secondary px-2 py-0.5">ردشده</Badge>;
  }
  if (item.needsSync) {
    return (
      <Badge variant="warning" className="gap-1 rounded-full bg-warning/10 px-2 py-0.5">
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

interface PlanGroup {
  planId: string;
  planName: string;
  items: PaypingCatalogItem[];
}

function groupByPlan(items: PaypingCatalogItem[]): PlanGroup[] {
  const groups = new Map<string, PlanGroup>();
  for (const item of items) {
    if (!item.planId) continue;
    const group = groups.get(item.planId) ?? {
      planId: item.planId,
      planName: item.planName ?? 'طرح',
      items: [],
    };
    group.items.push(item);
    groups.set(item.planId, group);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    items: group.items.sort(
      (a, b) =>
        INTERVAL_ORDER.indexOf(a.interval ?? 'PAYG') - INTERVAL_ORDER.indexOf(b.interval ?? 'PAYG'),
    ),
  }));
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
