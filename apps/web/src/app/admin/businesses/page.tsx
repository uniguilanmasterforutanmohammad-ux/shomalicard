'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Search } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AdminBusinessList, BusinessStatus } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

const STATUS_LABELS: Record<BusinessStatus, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING_REVIEW: 'در انتظار تأیید',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
  SUSPENDED: 'تعلیق‌شده',
};

export default function AdminBusinessesPage() {
  const session = useSession();
  const [data, setData] = useState<AdminBusinessList | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<BusinessStatus | ''>('PENDING_REVIEW');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (targetPage: number) => {
      try {
        setData(
          await api.adminBusinesses({
            page: targetPage,
            pageSize: 15,
            ...(status ? { status } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
          }),
        );
        setError(null);
      } catch (loadError) {
        setError(
          loadError instanceof ApiError ? loadError.message : 'دریافت فهرست کسب‌وکارها ناموفق بود.',
        );
      }
    },
    [search, status],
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
        <h1 className="text-2xl font-extrabold">بررسی کسب‌وکارها</h1>
        <p className="text-sm text-muted-foreground">
          تأیید، رد یا تعلیق کسب‌وکارها همراه با کارت ویزیت و بیولینک آن‌ها. تا تأیید مدیر، صفحه
          عمومی کسب‌وکار نمایش داده نمی‌شود.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive" title="دریافت اطلاعات ناموفق بود" role="alert">
          {error}
        </Alert>
      ) : null}

      <Card className="space-y-4 p-5">
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="نام کسب‌وکار، اسلاگ یا مالک"
            aria-label="جست‌وجوی کسب‌وکار"
          />
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as BusinessStatus | '')}
            aria-label="وضعیت کسب‌وکار"
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="PENDING_REVIEW">در انتظار تأیید</option>
            <option value="PUBLISHED">منتشرشده</option>
            <option value="REJECTED">ردشده</option>
            <option value="SUSPENDED">تعلیق‌شده</option>
            <option value="DRAFT">پیش‌نویس</option>
          </Select>
          <Button type="submit" variant="outline">
            <Search className="size-4" aria-hidden />
            جست‌وجو
          </Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>{data ? `${faNumber(data.total)} کسب‌وکار` : 'در حال شمارش…'}</span>
          {data ? (
            <span className="font-semibold text-warning">
              {faNumber(data.pendingCount)} در انتظار تأیید
            </span>
          ) : null}
        </div>
      </Card>

      {data === null && !error ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-surface" />
          <Skeleton className="h-24 rounded-surface" />
        </div>
      ) : null}

      {data && data.items.length === 0 ? (
        <EmptyState
          icon={BriefcaseBusiness}
          title="کسب‌وکاری پیدا نشد"
          description="با تغییر فیلترها دوباره جست‌وجو کنید."
        />
      ) : null}

      {data && data.items.length > 0 ? (
        <div className="space-y-3">
          {data.items.map((business) => (
            <Link key={business.id} href={`/admin/businesses/${business.id}`} className="group">
              <Card className="flex flex-col gap-3 p-4 transition-colors group-hover:border-brand/40 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{business.name}</span>
                    <Badge className={`rounded-full px-2 py-0.5 ${statusClass(business.status)}`}>
                      {STATUS_LABELS[business.status]}
                    </Badge>
                    {business.hasCard ? (
                      <Badge className="rounded-full bg-secondary px-2 py-0.5">کارت ویزیت</Badge>
                    ) : null}
                    {business.hasBioLink ? (
                      <Badge className="rounded-full bg-secondary px-2 py-0.5">بیولینک</Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    مالک:{' '}
                    {business.owner.displayName ??
                      business.owner.email ??
                      business.owner.phone ??
                      'بدون نام'}
                    {' · '}
                    {[business.city?.name, business.category?.name].filter(Boolean).join(' · ') ||
                      'بدون شهر و دسته‌بندی'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {faNumber(business.mediaCount)} رسانه · {faNumber(business.reviewCount)} نظر ·
                    آخرین ویرایش {new Date(business.updatedAt).toLocaleDateString('fa-IR')}
                  </p>
                  {business.reviewNote ? (
                    <p className="text-xs text-destructive">یادداشت: {business.reviewNote}</p>
                  ) : null}
                </div>
                <ArrowLeft
                  className="size-4 shrink-0 text-brand transition-transform duration-(--motion) ease-motion group-hover:-translate-x-1"
                  aria-hidden
                />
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

function statusClass(status: BusinessStatus): string {
  if (status === 'PUBLISHED') return 'bg-success/10 text-success';
  if (status === 'PENDING_REVIEW') return 'bg-warning/10 text-warning';
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'bg-destructive/10 text-destructive';
  return 'bg-secondary text-muted-foreground';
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
