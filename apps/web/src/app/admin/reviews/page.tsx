'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AdminReviewList } from '@/lib/types';
import { ArrowRight, Star } from 'lucide-react';

type Filter = 'PENDING' | 'PUBLISHED' | 'REJECTED';

const FILTER_LABELS: Record<Filter, string> = {
  PENDING: 'در انتظار',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
};

export default function AdminReviewsPage() {
  const session = useSession();
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [data, setData] = useState<AdminReviewList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    let cancelled = false;

    setData(null);
    api
      .adminReviews(filter)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(loadError instanceof ApiError ? loadError.message : 'دریافت نظرات ناموفق بود.');
      });

    return () => {
      cancelled = true;
    };
  }, [session, filter]);

  async function moderate(id: string, status: 'PUBLISHED' | 'REJECTED') {
    setBusyId(id);
    setError(null);
    try {
      await api.moderateReview(id, status);
      setData(await api.adminReviews(filter));
    } catch (moderateError) {
      setError(
        moderateError instanceof ApiError ? moderateError.message : 'تغییر وضعیت نظر ناموفق بود.',
      );
    } finally {
      setBusyId(null);
    }
  }

  if (session.status === 'loading') {
    return (
      <div className="card-surface grid min-h-48 place-items-center p-8 text-sm text-muted-foreground">
        در حال بارگذاری…
      </div>
    );
  }

  if (session.status === 'error') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">برای مدیریت نظرات وارد شوید</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link
          href="/auth"
          className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
        >
          ورود به حساب
        </Link>
      </div>
    );
  }

  if (session.user.role !== 'ADMIN') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">دسترسی مدیر لازم است</h1>
        <p className="text-sm text-muted-foreground">
          این بخش فقط برای مدیران پلتفرم در دسترس است.
        </p>
        <Link
          href="/dashboard"
          className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
        >
          بازگشت به داشبورد
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
        </Link>
        <h1 className="text-2xl font-extrabold">مدیریت نظرات</h1>
        <p className="text-sm text-muted-foreground">
          نظرات ارسال‌شده را بررسی کنید؛ فقط نظرات منتشرشده در صفحه عمومی نمایش داده می‌شوند.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(FILTER_LABELS) as Filter[]).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`focus-ring rounded-full px-4 py-2 text-sm font-bold transition ${
              filter === status
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            {FILTER_LABELS[status]}
            {data ? ` (${data.counts[status]})` : ''}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {data === null ? (
        <div className="card-surface grid min-h-32 place-items-center p-6 text-sm text-muted-foreground">
          در حال دریافت نظرات…
        </div>
      ) : data.items.length === 0 ? (
        <div className="card-surface px-6 py-12 text-center text-sm text-muted-foreground">
          نظری در این وضعیت وجود ندارد.
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((review) => (
            <article key={review.id} className="card-surface space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link href={`/b/${review.business.slug}`} className="font-bold hover:text-brand">
                    {review.business.name}
                  </Link>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    /b/{review.business.slug}
                  </p>
                </div>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-warning/10 px-2 py-1 text-warning">
                  {Array.from({ length: review.rating }).map((_, index) => (
                    <Star key={index} className="size-3.5 fill-current" aria-hidden />
                  ))}
                </span>
              </div>
              {review.comment ? (
                <p className="text-sm leading-7 text-muted-foreground">{review.comment}</p>
              ) : (
                <p className="text-sm text-muted-foreground">بدون متن</p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{review.authorName ?? 'کاربر ناشناس'}</span>
                {review.authorIdentifier ? (
                  <span dir="ltr" className="rounded-full bg-secondary px-2 py-1">
                    {review.authorIdentifier}
                  </span>
                ) : null}
                <span>{new Date(review.createdAt).toLocaleDateString('fa-IR')}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {review.status !== 'PUBLISHED' ? (
                  <button
                    type="button"
                    onClick={() => moderate(review.id, 'PUBLISHED')}
                    disabled={busyId === review.id}
                    className="focus-ring rounded-full bg-success px-4 py-2 text-xs font-bold text-primary-foreground transition hover:bg-success/90 disabled:opacity-60"
                  >
                    تأیید و انتشار
                  </button>
                ) : null}
                {review.status !== 'REJECTED' ? (
                  <button
                    type="button"
                    onClick={() => moderate(review.id, 'REJECTED')}
                    disabled={busyId === review.id}
                    className="focus-ring rounded-full border border-border px-4 py-2 text-xs text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
                  >
                    رد کردن
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
