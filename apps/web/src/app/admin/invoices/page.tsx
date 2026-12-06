'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowRight, FilePlus2, Search } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { InvoiceList, InvoiceStatus, PaymentPurpose } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CurrencyToggle, Money } from '@/components/ui/currency-toggle';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input, Select } from '@/components/ui/input';
import { AdminLoading } from '@/components/admin-loading';

const PURPOSE_LABELS: Record<PaymentPurpose, string> = {
  PLAN_UPGRADE: 'ارتقای اشتراک',
  PLAN_RENEW: 'تمدید اشتراک',
  BOOST: 'افزایش بازدید',
  VERIFICATION: 'احراز هویت',
  ASSET_INQUIRY: 'استعلام شماره/کارت',
  WALLET_TOPUP: 'شارژ کیف پول',
};

type InvoiceRow = {
  id: string;
  number: string;
  title: string;
  buyer: string;
  purpose: string;
  status: string;
  issued: string;
  total: number;
};

export default function AdminInvoicesPage() {
  const router = useRouter();
  const session = useSession();
  const [data, setData] = useState<InvoiceList | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<InvoiceStatus | ''>('');
  const [purpose, setPurpose] = useState<PaymentPurpose | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [backfilling, setBackfilling] = useState(false);

  const load = useCallback(
    async (targetPage: number) => {
      try {
        setData(
          await api.adminInvoices({
            page: targetPage,
            pageSize: 15,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(status ? { status } : {}),
            ...(purpose ? { purpose } : {}),
          }),
        );
        setError(null);
      } catch (loadError) {
        setError(loadError instanceof ApiError ? loadError.message : 'دریافت فاکتورها ناموفق بود.');
      }
    },
    [search, status, purpose],
  );

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void load(page);
  }, [session, page, load]);

  function applyFilters(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    void load(1);
  }

  async function backfill() {
    setBackfilling(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.adminBackfillInvoices();
      setNotice(
        `بررسی ${faNumber(result.scanned)} پرداخت انجام شد و ${faNumber(result.created)} فاکتور جدید صادر شد.`,
      );
      await load(page);
    } catch (backfillError) {
      setError(
        backfillError instanceof ApiError
          ? backfillError.message
          : 'صدور فاکتورهای باقی‌مانده ناموفق بود.',
      );
    } finally {
      setBackfilling(false);
    }
  }

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const rows: InvoiceRow[] = (data?.items ?? []).map((invoice) => ({
    id: invoice.id,
    number: invoice.number,
    title: invoice.title,
    buyer: invoice.buyerName,
    purpose: PURPOSE_LABELS[invoice.purpose],
    status: invoice.status === 'VOID' ? 'باطل‌شده' : 'صادرشده',
    issued: new Date(invoice.issuedAt).toLocaleDateString('fa-IR'),
    total: invoice.totalToman,
  }));
  const columns: Column<InvoiceRow>[] = [
    {
      key: 'number',
      header: 'شماره',
      sortable: true,
      cell: (row) => (
        <span className="font-bold" dir="ltr">
          {row.number}
        </span>
      ),
    },
    { key: 'title', header: 'عنوان', sortable: true },
    { key: 'buyer', header: 'خریدار', sortable: true },
    {
      key: 'purpose',
      header: 'نوع',
      cell: (row) => <Badge className="rounded-full bg-secondary px-2 py-0.5">{row.purpose}</Badge>,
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
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold">فاکتورها</h1>
            <p className="text-sm text-muted-foreground">
              مشاهده و جست‌وجوی فاکتورهای صادرشده برای کاربران و صدور فاکتور پرداخت‌های قدیمی.
            </p>
          </div>
          <CurrencyToggle size="sm" />
        </div>
      </header>

      {error ? (
        <Alert variant="destructive" title="عملیات ناموفق بود">
          {error}
        </Alert>
      ) : null}
      {notice ? <Alert variant="success" title={notice} /> : null}

      <Card className="space-y-4 p-5">
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="شماره فاکتور، نام یا تماس خریدار"
            aria-label="جست‌وجوی فاکتور"
          />
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as InvoiceStatus | '')}
            aria-label="وضعیت فاکتور"
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="ISSUED">صادرشده</option>
            <option value="VOID">باطل‌شده</option>
          </Select>
          <Select
            value={purpose}
            onChange={(event) => setPurpose(event.target.value as PaymentPurpose | '')}
            aria-label="نوع فاکتور"
          >
            <option value="">همه انواع</option>
            <option value="PLAN_UPGRADE">ارتقای اشتراک</option>
            <option value="PLAN_RENEW">تمدید اشتراک</option>
            <option value="BOOST">افزایش بازدید</option>
            <option value="VERIFICATION">احراز هویت</option>
            <option value="WALLET_TOPUP">شارژ کیف پول</option>
          </Select>
          <Button type="submit" variant="outline">
            <Search className="size-4" aria-hidden />
            جست‌وجو
          </Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">
            {data ? `${faNumber(data.total)} فاکتور` : 'در حال شمارش…'}
          </p>
          <Button variant="outline" size="sm" onClick={backfill} disabled={backfilling}>
            <FilePlus2 className="size-4" aria-hidden />
            {backfilling ? 'در حال صدور…' : 'صدور فاکتور پرداخت‌های بدون فاکتور'}
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <DataTable<InvoiceRow>
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          loading={data === null && !error}
          pageSize={data?.pageSize ?? 15}
          searchKeys={['number', 'title', 'buyer']}
          searchPlaceholder="جست‌وجوی شماره، عنوان یا خریدار"
          emptyTitle="فاکتوری پیدا نشد"
          emptyDescription="با تغییر فیلترها دوباره جست‌وجو کنید یا فاکتور پرداخت‌های قدیمی را صادر کنید."
          onRowClick={(row) => {
            router.push(`/admin/invoices/${row.id}`);
          }}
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

function Loading() {
  return <AdminLoading />;
}

function LoginRequired({ message }: { message: string }) {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">برای مدیریت وارد شوید</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link href="/auth" className={buttonClasses('default', 'md')}>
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
      <Link href="/dashboard" className={buttonClasses('default', 'md')}>
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
