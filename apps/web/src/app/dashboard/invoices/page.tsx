'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { InvoiceList } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CurrencyToggle, Money } from '@/components/ui/currency-toggle';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Skeleton } from '@/components/ui/skeleton';

type InvoiceRow = {
  id: string;
  title: string;
  number: string;
  status: string;
  issued: string;
  total: number;
};

export default function MyInvoicesPage() {
  const router = useRouter();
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
  const rows: InvoiceRow[] = (data?.items ?? []).map((invoice) => ({
    id: invoice.id,
    title: invoice.title,
    number: invoice.number,
    status: invoice.status === 'VOID' ? 'باطل‌شده' : 'پرداخت‌شده',
    issued: new Date(invoice.issuedAt).toLocaleDateString('fa-IR'),
    total: invoice.totalToman,
  }));
  const columns: Column<InvoiceRow>[] = [
    { key: 'title', header: 'عنوان', sortable: true },
    {
      key: 'number',
      header: 'شماره',
      sortable: true,
      cell: (row) => (
        <span dir="ltr">{row.number}</span>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (row) => (
        <Badge
          className={`rounded-full px-2 py-0.5 ${
            row.status === 'باطل‌شده'
              ? 'bg-destructive/10 text-destructive'
              : 'bg-success/10 text-success'
          }`}
        >
          {row.status}
        </Badge>
      ),
    },
    { key: 'issued', header: 'تاریخ', sortable: true },
    {
      key: 'total',
      header: 'مبلغ',
      numeric: true,
      sortable: true,
      cell: (row) => <Money amount={row.total} />,
    },
  ];

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold">فاکتورهای من</h1>
            <p className="text-sm text-muted-foreground">
              فاکتور تمام پرداخت‌های موفق شما در یک‌جا؛ برای مشاهده یا چاپ روی هر فاکتور بزنید.
            </p>
          </div>
          <CurrencyToggle size="sm" />
        </div>
      </header>

      {error ? (
        <Alert variant="destructive" title="خطا در دریافت فاکتورها">
          {error}
        </Alert>
      ) : null}

      <Card className="p-5">
        <DataTable<InvoiceRow>
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          loading={data === null && !error}
          pageSize={data?.pageSize ?? 10}
          searchKeys={['title', 'number']}
          searchPlaceholder="جست‌وجوی عنوان یا شماره فاکتور"
          emptyTitle="هنوز فاکتوری ندارید"
          emptyDescription="پس از ارتقای اشتراک یا خرید افزایش بازدید، فاکتور به‌صورت خودکار صادر می‌شود."
          onRowClick={(row) => router.push(`/dashboard/invoices/${row.id}`)}
        />
        {totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between gap-3">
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
      </Card>
    </div>
  );
}
