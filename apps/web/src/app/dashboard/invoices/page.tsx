'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ReceiptText } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { InvoiceList } from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';

export default function MyInvoicesPage() {
  const session = useSession();
  const [data, setData] = useState<InvoiceList | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (targetPage: number) => {
    try {
      setData(await api.listMyInvoices({ page: targetPage, pageSize: 10 }));
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'دریافت فاکتورها ناموفق بود.');
    }
  }, []);

  useEffect(() => {
    if (session.status !== 'ready') return;
    void load(page);
  }, [session.status, page, load]);

  if (session.status === 'loading') {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 rounded-surface" />
        <Skeleton className="h-24 rounded-surface" />
      </div>
    );
  }

  if (session.status === 'error') {
    return (
      <Card className="mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">دسترسی به فاکتورها ممکن نیست</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link href="/auth" className={buttonClasses('default', 'md')}>
          ورود به حساب
        </Link>
      </Card>
    );
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
        </Link>
        <h1 className="text-2xl font-bold">فاکتورهای من</h1>
        <p className="text-sm text-muted-foreground">
          فاکتور تمام پرداخت‌های موفق شما در یک‌جا؛ برای مشاهده یا چاپ روی هر فاکتور بزنید.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive" title="خطا در دریافت فاکتورها">
          {error}
        </Alert>
      ) : null}

      {data === null && !error ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-surface" />
          <Skeleton className="h-24 rounded-surface" />
        </div>
      ) : null}

      {data && data.items.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="هنوز فاکتوری ندارید"
          description="پس از ارتقای اشتراک یا خرید افزایش بازدید، فاکتور به‌صورت خودکار صادر می‌شود."
          action={
            <Link href="/dashboard" className={buttonClasses('default', 'md')}>
              مشاهده طرح‌ها
            </Link>
          }
        />
      ) : null}

      {data && data.items.length > 0 ? (
        <div className="space-y-3">
          {data.items.map((invoice) => (
            <Link key={invoice.id} href={`/dashboard/invoices/${invoice.id}`} className="group">
              <Card className="flex flex-col gap-3 p-5 transition-colors group-hover:border-brand/40 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold">{invoice.title}</h2>
                    <Badge
                      className={`rounded-full px-2 py-0.5 ${
                        invoice.status === 'VOID'
                          ? 'bg-destructive/10 text-destructive'
                          : 'bg-success/10 text-success'
                      }`}
                    >
                      {invoice.status === 'VOID' ? 'باطل‌شده' : 'پرداخت‌شده'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    شماره <span dir="ltr">{invoice.number}</span> ·{' '}
                    {new Date(invoice.issuedAt).toLocaleDateString('fa-IR')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold">{formatToman(invoice.totalToman)}</span>
                  <ArrowLeft
                    className="size-4 text-brand transition-transform duration-(--motion) ease-motion group-hover:-translate-x-1"
                    aria-hidden
                  />
                </div>
              </Card>
            </Link>
          ))}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
              >
                صفحه قبل
              </Button>
              <span className="text-xs text-muted-foreground">
                صفحه {faNumber(page)} از {faNumber(totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages}
              >
                صفحه بعد
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
