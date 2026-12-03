'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BadgeCheck, ShieldCheck, UserRound } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { buttonClasses } from '@/components/ui/button';
import type { InquiryResultItem } from '@/lib/types';

export default function ProfilePage() {
  const session = useSession();
  const [results, setResults] = useState<InquiryResultItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;
    api
      .myInquiryResults()
      .then((items) => {
        if (!cancelled) setResults(items);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'دریافت نتایج استعلام ناموفق بود.');
      });
    return () => {
      cancelled = true;
    };
  }, [session.status]);

  const user = session.status === 'ready' ? session.user : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <UserRound className="size-6 text-brand" aria-hidden />
        <h1 className="text-xl font-extrabold">پروفایل کاربری</h1>
      </div>

      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}

      <Card className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-bold">{user?.displayName ?? 'کاربر شمالی‌کارد'}</p>
            <p className="mt-1 text-sm text-muted-foreground" dir="ltr">
              {user?.phone ?? user?.email ?? '—'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user?.phoneVerified ? (
              <Badge variant="success">
                <BadgeCheck className="me-1 size-3.5" aria-hidden />
                موبایل تأییدشده
              </Badge>
            ) : null}
            {user?.emailVerified ? <Badge variant="success">ایمیل تأییدشده</Badge> : null}
            {user?.role === 'ADMIN' ? <Badge variant="brand">مدیر</Badge> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Link href="/dashboard/verifications" className={buttonClasses('outline', 'sm')}>
            <ShieldCheck className="size-4" aria-hidden />
            احراز هویت و نشان‌ها
          </Link>
          <Link href="/dashboard/invoices" className={buttonClasses('ghost', 'sm')}>
            فاکتورها
          </Link>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-bold">نتایج استعلام‌های ثبت‌شده</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            همه استعلام‌های انجام‌شده به نام شما در پروفایل ذخیره می‌شوند.
          </p>
        </div>
        {!results ? (
          <Skeleton className="h-32" />
        ) : results.length === 0 ? (
          <EmptyState
            title="هنوز استعلامی ثبت نشده"
            description="پس از انجام احراز هویت، نتایج اینجا نمایش داده می‌شود."
          />
        ) : (
          <DataTable
            rows={results.map((item) => ({
              id: item.id,
              title: item.title,
              provider: item.provider === 'API_IR' ? 'API.ir' : 'زحل',
              status: item.success ? 'موفق' : 'ناموفق',
              date: new Date(item.createdAt).toLocaleDateString('fa-IR'),
            }))}
            rowKey={(row) => row.id}
            pageSize={10}
            searchKeys={['title', 'provider']}
            columns={[
              { key: 'title', header: 'استعلام' },
              { key: 'provider', header: 'سرویس' },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => (
                  <Badge variant={row.status === 'موفق' ? 'success' : 'destructive'}>
                    {row.status}
                  </Badge>
                ),
              },
              { key: 'date', header: 'تاریخ' },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
