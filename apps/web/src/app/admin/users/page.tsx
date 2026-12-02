'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, ShieldCheck, Users } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AdminUserList } from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = {
  TRIALING: 'آزمایشی',
  ACTIVE: 'فعال',
  PAST_DUE: 'معوق',
  CANCELED: 'لغوشده',
  EXPIRED: 'منقضی',
};

export default function AdminUsersPage() {
  const session = useSession();
  const [data, setData] = useState<AdminUserList | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'USER' | 'ADMIN' | ''>('');
  const [status, setStatus] = useState<'active' | 'inactive' | ''>('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (targetPage: number) => {
      try {
        setData(
          await api.adminUsers({
            page: targetPage,
            pageSize: 15,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(role ? { role } : {}),
            ...(status ? { status } : {}),
          }),
        );
        setError(null);
      } catch (loadError) {
        setError(
          loadError instanceof ApiError ? loadError.message : 'دریافت فهرست کاربران ناموفق بود.',
        );
      }
    },
    [search, role, status],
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

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">مدیریت کاربران</h1>
        <p className="text-sm text-muted-foreground">
          جست‌وجوی حساب‌ها و مشاهده کامل کسب‌وکارها، اشتراک، پرداخت‌ها، فاکتورها، تیکت‌ها و فعالیت
          هر کاربر.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive" title="دریافت اطلاعات ناموفق بود" role="alert">
          {error}
        </Alert>
      ) : null}

      <Card className="space-y-4 p-5">
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="نام، ایمیل یا شماره موبایل"
            aria-label="جست‌وجوی کاربر"
          />
          <Select
            value={role}
            onChange={(event) => setRole(event.target.value as 'USER' | 'ADMIN' | '')}
            aria-label="نقش کاربر"
          >
            <option value="">همه نقش‌ها</option>
            <option value="USER">کاربر</option>
            <option value="ADMIN">مدیر</option>
          </Select>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as 'active' | 'inactive' | '')}
            aria-label="وضعیت حساب"
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </Select>
          <Button type="submit" variant="outline">
            <Search className="size-4" aria-hidden />
            جست‌وجو
          </Button>
        </form>
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">
          {data ? `${faNumber(data.total)} حساب کاربری` : 'در حال شمارش…'}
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
          icon={Users}
          title="کاربری پیدا نشد"
          description="عبارت جست‌وجو یا فیلترها را تغییر دهید."
        />
      ) : null}

      {data && data.items.length > 0 ? (
        <div className="space-y-3">
          {data.items.map((user) => (
            <Link key={user.id} href={`/admin/users/${user.id}`} className="group">
              <Card className="flex flex-col gap-3 p-4 transition-colors group-hover:border-brand/40 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">
                      {user.displayName ?? user.email ?? user.phone ?? 'کاربر بدون نام'}
                    </span>
                    {user.role === 'ADMIN' ? (
                      <Badge className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-brand">
                        <ShieldCheck className="size-3" aria-hidden />
                        مدیر
                      </Badge>
                    ) : null}
                    <Badge
                      className={`rounded-full px-2 py-0.5 ${
                        user.isActive
                          ? 'bg-success/10 text-success'
                          : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      {user.isActive ? 'فعال' : 'غیرفعال'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {user.email ? <span dir="ltr">{user.email}</span> : null}
                    {user.email && user.phone ? ' · ' : null}
                    {user.phone ? <span dir="ltr">{user.phone}</span> : null}
                    {' · '}
                    عضویت {new Date(user.createdAt).toLocaleDateString('fa-IR')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {faNumber(user.counts.businesses)} کسب‌وکار · {faNumber(user.counts.invoices)}{' '}
                    فاکتور · {faNumber(user.counts.tickets)} تیکت
                    {user.subscription ? (
                      <>
                        {' · '}طرح {user.subscription.plan.name} (
                        {SUBSCRIPTION_STATUS_LABELS[user.subscription.status] ??
                          user.subscription.status}
                        )
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-end">
                    <p className="text-xs text-muted-foreground">مجموع پرداخت موفق</p>
                    <p className="font-bold">{formatToman(user.totalPaidToman)}</p>
                  </div>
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
