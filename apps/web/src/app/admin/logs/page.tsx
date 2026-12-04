'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowRight, ScrollText, Search } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AuditLogList } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { AdminLoading } from '@/components/admin-loading';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Select } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const PAGE_SIZE = 50;
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

function statusVariant(code: number) {
  if (code >= 500) return 'destructive' as const;
  if (code >= 400) return 'warning' as const;
  if (code >= 300) return 'secondary' as const;
  return 'success' as const;
}

export default function AdminLogsPage() {
  const session = useSession();
  const [data, setData] = useState<AuditLogList | null>(null);
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (targetPage: number) => {
      try {
        setData(
          await api.adminLogs({
            page: targetPage,
            pageSize: PAGE_SIZE,
            ...(method ? { method } : {}),
            ...(status.trim() ? { statusCode: Number(status) } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
          }),
        );
        setError(null);
      } catch (loadError) {
        setError(
          loadError instanceof ApiError ? loadError.message : 'دریافت لاگ‌ها ناموفق بود.',
        );
      }
    },
    [method, status, search],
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

  if (session.status === 'loading') return <AdminLoading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">لاگ فعالیت‌ها</h1>
        <p className="text-sm text-muted-foreground">
          همه‌ی درخواست‌های ثبت‌شده در سایت: کاربر، مسیر، وضعیت، زمان پاسخ و آدرس IP.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive" title="دریافت لاگ‌ها ناموفق بود" role="alert">
          {error}
        </Alert>
      ) : null}

      <Card className="space-y-4 p-5">
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="جست‌وجو در مسیر، مثلاً /admin"
            aria-label="جست‌وجوی مسیر"
            dir="ltr"
          />
          <Select
            value={method}
            onChange={(event) => setMethod(event.target.value)}
            aria-label="نوع درخواست"
          >
            <option value="">همه متدها</option>
            {METHODS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <Input
            value={status}
            onChange={(event) => setStatus(event.target.value.replace(/\D/g, ''))}
            placeholder="کد وضعیت"
            aria-label="کد وضعیت"
            inputMode="numeric"
            dir="ltr"
            className="sm:w-32"
          />
          <Button type="submit" variant="outline">
            <Search className="size-4" aria-hidden />
            جست‌وجو
          </Button>
        </form>
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">
          {data ? `${faNumber(data.total)} رویداد ثبت‌شده` : 'در حال شمارش…'}
        </p>
      </Card>

      {data === null && !error ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-surface" />
          <Skeleton className="h-24 rounded-surface" />
        </div>
      ) : null}

      {data && data.items.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="رویدادی پیدا نشد"
          description="عبارت جست‌وجو یا فیلترها را تغییر دهید."
        />
      ) : null}

      {data && data.items.length > 0 ? (
        <div className="space-y-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>زمان</TableHead>
                <TableHead>متد</TableHead>
                <TableHead>مسیر</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>مدت</TableHead>
                <TableHead>کاربر</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {new Date(entry.createdAt).toLocaleString('fa-IR')}
                  </TableCell>
                  <TableCell>
                    <Badge variant={entry.method === 'GET' ? 'secondary' : 'brand'}>
                      {entry.method}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-64 truncate text-xs" dir="ltr" title={entry.path}>
                    {entry.path}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(entry.statusCode)}>
                      {faNumber(entry.statusCode)}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {faNumber(entry.durationMs)} ms
                  </TableCell>
                  <TableCell className="max-w-40 truncate text-xs" dir="ltr">
                    {entry.userId ?? '—'}
                    {entry.userRole ? ` · ${entry.userRole}` : ''}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs" dir="ltr">
                    {entry.ip ?? '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {totalPages > 1 ? (
            <Pagination page={page} total={totalPages} onChange={setPage} size="sm" />
          ) : null}
        </div>
      ) : null}
    </div>
  );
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
      <h1 className="text-xl font-bold">دسترسی ندارید</h1>
      <p className="text-sm text-muted-foreground">این بخش فقط برای مدیران پلتفرم است.</p>
      <Link href="/dashboard" className={buttonClasses('outline', 'md')}>
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
