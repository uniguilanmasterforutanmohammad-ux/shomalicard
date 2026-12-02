'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BusinessForm } from '@/components/business-form';
import { MediaManager } from '@/components/media-manager';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { BusinessDetail, BusinessInput, BusinessStatus, DirectoryFilters } from '@/lib/types';
import { ArrowRight } from 'lucide-react';

const STATUS_LABELS: Record<BusinessStatus, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING_REVIEW: 'در انتظار تأیید',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
  SUSPENDED: 'تعلیق‌شده',
};

export default function EditBusinessPage() {
  const router = useRouter();
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const session = useSession();
  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [filters, setFilters] = useState<DirectoryFilters | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.status !== 'ready' || !id) return;
    let cancelled = false;

    Promise.all([api.getBusiness(id), api.directoryFilters()])
      .then(([detail, filterOptions]) => {
        if (cancelled) return;
        setBusiness(detail);
        setFilters(filterOptions);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof ApiError ? error.message : 'دریافت اطلاعات کسب‌وکار ناموفق بود.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [session.status, id]);

  async function save(input: BusinessInput) {
    const updated = await api.updateBusiness(id, input);
    setBusiness(updated);
    setNotice('تغییرات ذخیره شد.');
    setActionError(null);
  }

  async function togglePublish() {
    if (!business) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const updated =
        business.status === 'PUBLISHED' || business.status === 'PENDING_REVIEW'
          ? await api.unpublishBusiness(business.id)
          : await api.publishBusiness(business.id);
      setBusiness(updated);
      setNotice(
        updated.status === 'PUBLISHED'
          ? 'کسب‌وکار منتشر شد و در دایرکتوری نمایش داده می‌شود.'
          : updated.status === 'PENDING_REVIEW'
            ? 'درخواست انتشار ثبت شد و پس از تأیید مدیران نمایش داده می‌شود.'
            : 'کسب‌وکار به پیش‌نویس منتقل شد.',
      );
    } catch (error) {
      setActionError(error instanceof ApiError ? error.message : 'تغییر وضعیت ناموفق بود.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!business) return;
    if (!window.confirm(`کسب‌وکار «${business.name}» حذف شود؟ این کار قابل بازگشت نیست.`)) {
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await api.deleteBusiness(business.id);
      router.replace('/dashboard');
    } catch (error) {
      setActionError(error instanceof ApiError ? error.message : 'حذف کسب‌وکار ناموفق بود.');
      setBusy(false);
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
        <h1 className="text-xl font-bold">دسترسی ممکن نیست</h1>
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

  if (loadError) {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">کسب‌وکار پیدا نشد</h1>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Link
          href="/dashboard"
          className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
        >
          بازگشت به داشبورد
        </Link>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="card-surface grid min-h-48 place-items-center p-8 text-sm text-muted-foreground">
        در حال دریافت اطلاعات…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold">{business.name}</h1>
              <span className="rounded-full bg-secondary px-2 py-1 text-xs font-bold text-muted-foreground">
                {STATUS_LABELS[business.status]}
              </span>
            </div>
            <p className="text-sm text-muted-foreground" dir="ltr">
              /b/{business.slug}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={togglePublish}
              disabled={busy || business.status === 'SUSPENDED'}
              className="focus-ring rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {business.status === 'PUBLISHED'
                ? 'لغو انتشار'
                : business.status === 'PENDING_REVIEW'
                  ? 'لغو درخواست انتشار'
                  : 'ارسال برای تأیید'}
            </button>
            {business.status === 'PUBLISHED' ? (
              <Link
                href={`/b/${business.slug}`}
                className="focus-ring rounded-full border border-border px-4 py-2 text-sm text-muted-foreground transition hover:border-brand/40 hover:text-foreground"
              >
                مشاهده صفحه عمومی
              </Link>
            ) : null}
            <Link
              href={`/dashboard/businesses/${business.id}/boost`}
              className="focus-ring rounded-full border border-border px-4 py-2 text-sm text-muted-foreground transition hover:border-warning/40 hover:text-warning"
            >
              افزایش بازدید
            </Link>
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="focus-ring rounded-full border border-border px-4 py-2 text-sm text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
            >
              حذف
            </button>
          </div>
        </div>
      </header>

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </div>
      ) : null}
      {business.reviewNote ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          یادداشت بررسی مدیران: {business.reviewNote}
        </div>
      ) : null}
      {actionError ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {actionError}
        </div>
      ) : null}

      <BusinessForm
        initial={business}
        filters={filters}
        submitLabel="ذخیره تغییرات"
        allowedLinkTypes={business.allowedLinkTypes ?? null}
        onSubmit={save}
      />

      <MediaManager business={business} onChange={setBusiness} />
    </div>
  );
}
