'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BadgeCheck, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Money } from '@/components/ui/currency-toggle';
import { Skeleton } from '@/components/ui/skeleton';
import type { VerificationCatalog, VerificationRequest, VerificationType } from '@/lib/types';

const TYPE_META: Record<
  VerificationType,
  { title: string; icon: typeof BadgeCheck; tone: string }
> = {
  WHITE_TICK: { title: 'تیک سفید', icon: BadgeCheck, tone: 'text-brand' },
  BLUE_TICK: { title: 'تیک آبی', icon: Sparkles, tone: 'text-sky-500' },
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'در حال تکمیل',
  AWAITING_PAYMENT: 'در انتظار پرداخت',
  PAID: 'پرداخت‌شده',
  PROCESSING: 'در حال استعلام',
  COMPLETED: 'تکمیل‌شده',
  FAILED: 'ناموفق',
};

function resumeTarget(
  requests: VerificationRequest[],
  type: VerificationType,
): VerificationRequest | null {
  const list = requests.filter((request) => request.type === type);
  if (list.length === 0) return null;

  const completed = list.find((request) => request.status === 'COMPLETED');
  if (completed) return completed;

  const inFlight = list.find(
    (request) => request.status === 'PAID' || request.status === 'PROCESSING',
  );
  if (inFlight) return inFlight;

  const completedValue = (request: VerificationRequest) =>
    request.steps
      .filter((step) => step.status === 'COMPLETED')
      .reduce((sum, step) => sum + step.priceToman, 0);
  const filledCount = (request: VerificationRequest) =>
    request.steps.filter((step) => step.input !== null).length;

  return [...list].sort(
    (a, b) =>
      completedValue(b) - completedValue(a) ||
      filledCount(b) - filledCount(a) ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0];
}

export default function VerificationsPage() {
  const router = useRouter();
  const session = useSession();
  const [catalog, setCatalog] = useState<VerificationCatalog | null>(null);
  const [requests, setRequests] = useState<VerificationRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState<VerificationType | null>(null);

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;
    Promise.all([api.verificationCatalog(), api.listMyVerifications()])
      .then(([cat, list]) => {
        if (cancelled) return;
        setCatalog(cat);
        setRequests(list);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'دریافت اطلاعات احراز هویت ناموفق بود.');
      });
    return () => {
      cancelled = true;
    };
  }, [session.status]);

  async function start(type: VerificationType) {
    setStarting(type);
    setError(null);
    try {
      const request = await api.startVerification(type);
      router.push(`/dashboard/verifications/${request.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'شروع احراز هویت ناموفق بود.');
      setStarting(null);
    }
  }

  const visibleRequests =
    requests?.filter((request) => {
      if (request.status !== 'DRAFT') return true;
      const best = resumeTarget(requests, request.type);
      return !best || best.id === request.id;
    }) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-6 text-brand" aria-hidden />
        <div>
          <h1 className="text-xl font-extrabold">احراز هویت و نشان‌ها</h1>
          <p className="text-sm text-muted-foreground">
            با انجام استعلام‌های تعیین‌شده توسط مدیر، نشان تیک سفید یا آبی بگیرید.
          </p>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}

      {!catalog ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : catalog.configs.length === 0 ? (
        <EmptyState
          title="احراز هویت پیکربندی نشده است"
          description="مدیر هنوز استعلام‌های لازم برای نشان‌ها را تعیین نکرده است."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {catalog.configs.map((config) => {
            const meta = TYPE_META[config.type];
            const Icon = meta.icon;
            const total = config.steps.reduce((sum, step) => sum + step.service.priceToman, 0);
            const active = requests ? resumeTarget(requests, config.type) : null;
            const done = active?.status === 'COMPLETED';
            return (
              <Card key={config.type} className="flex flex-col gap-4 p-5">
                <div className="flex items-start gap-3">
                  <span
                    className={`grid size-11 place-items-center rounded-full bg-secondary ${meta.tone}`}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-bold">{config.title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{config.description}</p>
                  </div>
                </div>
                <ol className="space-y-1.5 text-sm text-muted-foreground">
                  {config.steps.map((step, index) => (
                    <li key={step.service.id} className="flex items-center justify-between gap-2">
                      <span>
                        {index + 1}. {step.service.title}
                      </span>
                      <Money amount={step.service.priceToman} className="text-xs" />
                    </li>
                  ))}
                </ol>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3">
                  <span className="text-sm">
                    مبلغ کل: <Money amount={total} className="font-bold" />
                  </span>
                  <Button
                    onClick={() =>
                      done && active
                        ? router.push(`/dashboard/verifications/${active.id}`)
                        : start(config.type)
                    }
                    disabled={starting !== null}
                  >
                    {starting === config.type ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : null}
                    {done ? 'مشاهده نتیجه' : active ? 'ادامه احراز هویت' : 'شروع احراز هویت'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="space-y-4 p-5">
        <h2 className="font-bold">درخواست‌های من</h2>
        {!visibleRequests ? (
          <Skeleton className="h-32" />
        ) : visibleRequests.length === 0 ? (
          <EmptyState
            title="هنوز درخواستی ندارید"
            description="یکی از نشان‌های بالا را شروع کنید."
          />
        ) : (
          <DataTable
            rows={visibleRequests.map((request) => ({
              id: request.id,
              type: request.typeLabel,
              status: STATUS_LABELS[request.status] ?? request.status,
              total: request.totalToman,
              date: new Date(request.createdAt).toLocaleDateString('fa-IR'),
            }))}
            rowKey={(row) => row.id}
            pageSize={10}
            columns={[
              {
                key: 'type',
                header: 'نوع',
                cell: (row) => (
                  <Link
                    href={`/dashboard/verifications/${row.id}`}
                    className="font-semibold hover:text-brand"
                  >
                    {row.type}
                  </Link>
                ),
              },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge variant="secondary">{row.status}</Badge>,
              },
              {
                key: 'total',
                header: 'مبلغ',
                numeric: true,
                cell: (row) => <Money amount={row.total} />,
              },
              { key: 'date', header: 'تاریخ' },
            ]}
            onRowClick={(row) => router.push(`/dashboard/verifications/${row.id}`)}
          />
        )}
      </Card>
    </div>
  );
}
