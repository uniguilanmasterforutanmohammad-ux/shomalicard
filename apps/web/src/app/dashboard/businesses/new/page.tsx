'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { BusinessForm } from '@/components/business-form';
import { MediaManager } from '@/components/media-manager';
import { useSession } from '@/lib/use-session';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type {
  BusinessDetail,
  BusinessInput,
  BusinessStatus,
  DirectoryFilters,
  InquiryProfile,
} from '@/lib/types';
import { ArrowRight, Loader2, ShieldCheck } from 'lucide-react';

const STATUS_LABELS: Record<BusinessStatus, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING_REVIEW: 'در انتظار تأیید',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
  SUSPENDED: 'تعلیق‌شده',
};

export default function NewBusinessPage() {
  const router = useRouter();
  const session = useSession();
  const [filters, setFilters] = useState<DirectoryFilters | null>(null);
  const [allowedLinkTypes, setAllowedLinkTypes] = useState<string[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [identity, setIdentity] = useState<InquiryProfile | null | undefined>(undefined);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [created, setCreated] = useState<BusinessDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;

    Promise.all([api.directoryFilters(), api.linkPolicy()])
      .then(([filterOptions, policy]) => {
        if (cancelled) return;
        setFilters(filterOptions);
        setAllowedLinkTypes(policy.allowedLinkTypes);
      })
      .catch(() => {
        if (!cancelled) setLoadError('دریافت شهرها و دسته‌بندی‌ها ناموفق بود.');
      });

    api
      .myInquiryProfile()
      .then((profile) => {
        if (!cancelled) setIdentity(profile);
      })
      .catch(() => {
        if (!cancelled) setIdentity(null);
      });

    return () => {
      cancelled = true;
    };
  }, [session.status]);

  async function startIdentityVerification() {
    setVerifyLoading(true);
    setVerifyError(null);
    try {
      const request = await api.startVerification('WHITE_TICK');
      const returnTo = encodeURIComponent('/dashboard/businesses/new');
      router.push(`/dashboard/verifications/${request.id}?returnTo=${returnTo}`);
    } catch (err) {
      setVerifyError(err instanceof ApiError ? err.message : 'شروع احراز هویت ناموفق بود.');
      setVerifyLoading(false);
    }
  }

  async function create(input: BusinessInput) {
    const business = await api.createBusiness(input);
    setCreated(business);
    setNotice('کسب‌وکار ساخته شد. اکنون می‌توانید تغییرات را ذخیره کنید یا برای تأیید ارسال کنید.');
    setActionError(null);
  }

  async function save(input: BusinessInput) {
    if (!created) return;
    const updated = await api.updateBusiness(created.id, input);
    setCreated(updated);
    setNotice('تغییرات ذخیره شد.');
    setActionError(null);
  }

  async function togglePublish() {
    if (!created) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const updated =
        created.status === 'PUBLISHED' || created.status === 'PENDING_REVIEW'
          ? await api.unpublishBusiness(created.id)
          : await api.publishBusiness(created.id);
      setCreated(updated);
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
        <h1 className="text-xl font-bold">برای ساخت کسب‌وکار وارد شوید</h1>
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

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
            <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold">
            {created ? created.name : 'کسب‌وکار جدید'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {created
              ? `وضعیت: ${STATUS_LABELS[created.status]} — می‌توانید اطلاعات را ویرایش و دوباره ذخیره کنید.`
              : 'اطلاعات اصلی و سه سطح عمومی کارت، بیولینک و صفحه اختصاصی را تکمیل کنید.'}
          </p>
        </div>
      </header>

      {loadError ? (
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
          {loadError}
        </div>
      ) : null}

      {identity !== undefined && !identity?.nationalCode ? (
        <Alert variant="warning" title="برای تکمیل کسب‌وکار ابتدا هویت خود را احراز کنید">
          <p>
            افزودن شمارهٔ تأییدشده و کارت بانکی به احراز هویت نیاز دارد. اطلاعاتی که تا اینجا وارد
            کرده‌اید حفظ می‌شود و پس از احراز هویت به همین صفحه برمی‌گردید.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button onClick={startIdentityVerification} disabled={verifyLoading}>
              {verifyLoading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <ShieldCheck className="size-4" aria-hidden />
              )}
              احراز هویت
            </Button>
            <Link
              href="/dashboard/verifications"
              className="text-xs text-muted-foreground underline-offset-4 hover:underline"
            >
              صفحهٔ احراز هویت
            </Link>
          </div>
          {verifyError ? <p className="mt-2 text-xs text-destructive">{verifyError}</p> : null}
        </Alert>
      ) : null}

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </div>
      ) : null}
      {actionError ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {actionError}
        </div>
      ) : null}

      {created ? (
        <>
          <BusinessForm
            initial={created}
            filters={filters}
            submitLabel="ذخیره تغییرات"
            allowedLinkTypes={created.allowedLinkTypes ?? allowedLinkTypes}
            onSubmit={save}
            footerActions={
              <>
                <button
                  type="button"
                  onClick={togglePublish}
                  disabled={busy || created.status === 'SUSPENDED'}
                  className="focus-ring rounded-full border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:border-brand/40 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {created.status === 'PUBLISHED'
                    ? 'لغو انتشار'
                    : created.status === 'PENDING_REVIEW'
                      ? 'لغو درخواست انتشار'
                      : 'ارسال برای تأیید'}
                </button>
                {created.status === 'PUBLISHED' ? (
                  <Link
                    href={`/b/${created.slug}`}
                    className="focus-ring rounded-full border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:border-brand/40 hover:text-foreground"
                  >
                    مشاهده صفحه عمومی
                  </Link>
                ) : null}
              </>
            }
          />
          <MediaManager business={created} onChange={setCreated} />
        </>
      ) : (
        <BusinessForm
          filters={filters}
          submitLabel="ساخت کسب‌وکار"
          allowedLinkTypes={allowedLinkTypes}
          onSubmit={create}
        />
      )}
    </div>
  );
}
