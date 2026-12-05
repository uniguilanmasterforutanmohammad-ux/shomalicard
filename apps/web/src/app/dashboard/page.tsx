'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ComponentType } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CreditCard,
  LayoutGrid,
  Link2,
  LogOut,
  Plus,
  ReceiptText,
  Rocket,
  ShieldCheck,
  Store,
  TicketCheck,
  UserRound,
} from 'lucide-react';
import { api, ApiError, setAccessToken } from '@/lib/api';
import { clearSession, useSession } from '@/lib/use-session';
import { AnalyticsPanel } from '@/components/analytics-panel';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { faNumber } from '@/lib/utils';
import type { BusinessStatus, BusinessSummary } from '@/lib/types';

const STATUS_LABELS: Record<BusinessStatus, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING_REVIEW: 'در انتظار تأیید',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
  SUSPENDED: 'تعلیق‌شده',
};

export default function DashboardPage() {
  const router = useRouter();
  const session = useSession();
  const [businesses, setBusinesses] = useState<BusinessSummary[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;

    api
      .listMyBusinesses()
      .then((items) => {
        if (!cancelled) setBusinesses(items);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setListError(error instanceof ApiError ? error.message : 'دریافت کسب‌وکارها ناموفق بود.');
      });

    return () => {
      cancelled = true;
    };
  }, [session.status]);

  async function refreshBusinesses() {
    try {
      const items = await api.listMyBusinesses();
      setBusinesses(items);
      setListError(null);
    } catch (error: unknown) {
      setListError(error instanceof ApiError ? error.message : 'دریافت کسب‌وکارها ناموفق بود.');
    }
  }

  async function toggleDisplay(business: BusinessSummary) {
    setTogglingId(business.id);
    setActionError(null);
    try {
      if (business.status === 'PUBLISHED' || business.status === 'PENDING_REVIEW') {
        await api.unpublishBusiness(business.id);
      } else {
        await api.publishBusiness(business.id);
      }
      await refreshBusinesses();
    } catch (error: unknown) {
      setActionError(error instanceof ApiError ? error.message : 'تغییر وضعیت نمایش ناموفق بود.');
    } finally {
      setTogglingId(null);
    }
  }

  async function logout() {
    await api.logout().catch(() => undefined);
    setAccessToken(null);
    clearSession();
    router.replace('/auth');
  }

  if (session.status === 'loading') {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 rounded-surface" />
        <Skeleton className="h-48 rounded-surface" />
        <Skeleton className="h-32 rounded-surface" />
      </div>
    );
  }

  if (session.status === 'error') {
    return (
      <Card className="mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">دسترسی به داشبورد ممکن نیست</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link href="/auth" className={buttonClasses('default', 'md')}>
          ورود به حساب
        </Link>
      </Card>
    );
  }

  const { user } = session;
  const identifier = user.phone ?? user.email ?? 'کاربر';

  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">داشبورد</h1>
          <p className="text-sm text-muted-foreground">
            خوش آمدید، <span dir="ltr">{identifier}</span>
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="brand" className="rounded-full bg-brand/10 px-2 py-1">
              {user.role === 'ADMIN' ? 'مدیر' : 'کاربر'}
            </Badge>
            {user.phoneVerified ? (
              <Badge className="gap-1 rounded-full bg-secondary px-2 py-1">
                <BadgeCheck className="size-3.5 text-success" aria-hidden />
                موبایل تأیید شده
              </Badge>
            ) : null}
            {user.emailVerified ? (
              <Badge className="gap-1 rounded-full bg-secondary px-2 py-1">
                <BadgeCheck className="size-3.5 text-success" aria-hidden />
                ایمیل تأیید شده
              </Badge>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 self-start">
          <Link href="/dashboard/businesses/new" className={buttonClasses('default', 'md')}>
            <Plus className="size-4" aria-hidden />
            کسب‌وکار جدید
          </Link>
          <Link href="/support" className={buttonClasses('outline', 'md')}>
            <TicketCheck className="size-4" aria-hidden />
            پشتیبانی
          </Link>
          <Link href="/dashboard/invoices" className={buttonClasses('outline', 'md')}>
            <ReceiptText className="size-4" aria-hidden />
            فاکتورها
          </Link>
          {user.role === 'ADMIN' ? (
            <Link href="/admin" className={buttonClasses('outline', 'md')}>
              <ShieldCheck className="size-4" aria-hidden />
              پنل مدیریت
            </Link>
          ) : null}
          <Button variant="ghost" onClick={logout}>
            <LogOut className="size-4" aria-hidden />
            خروج از حساب
          </Button>
        </div>
      </Card>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <LayoutGrid className="size-5 text-brand" aria-hidden />
          <h2 className="text-lg font-bold">دسترسی سریع</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickLink
            href="/dashboard/businesses/new"
            icon={Plus}
            title="کسب‌وکار جدید"
            description="ساخت کارت ویزیت و بیولینک"
          />
          <QuickLink
            href="/directory/business-cards"
            icon={Store}
            title="کارت ویزیت‌ها"
            description="مرور و لایک کسب‌وکارها"
          />
          <QuickLink
            href="/directory/biolinks"
            icon={Link2}
            title="بیولینک‌ها"
            description="کشف صفحه‌های سبک کسب‌وکارها"
          />
          <QuickLink
            href="/dashboard/subscription"
            icon={CreditCard}
            title="طرح و اشتراک"
            description="ارتقا و تمدید اشتراک"
          />
          <QuickLink
            href="/dashboard/invoices"
            icon={ReceiptText}
            title="فاکتورها"
            description="پرداخت‌ها و صورتحساب‌ها"
          />
          <QuickLink
            href="/dashboard/verifications"
            icon={ShieldCheck}
            title="احراز هویت"
            description="نشان تیک سفید و آبی"
          />
          <QuickLink
            href="/dashboard/profile"
            icon={UserRound}
            title="پروفایل"
            description="اطلاعات هویتی و استعلام‌ها"
          />
          <QuickLink
            href="/support"
            icon={TicketCheck}
            title="پشتیبانی"
            description="ثبت تیکت و گفتگو"
          />
        </div>
      </section>

      <AnalyticsPanel />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">کسب‌وکارهای من</h2>
          {businesses ? (
            <Badge className="rounded-full bg-secondary px-3 py-1">
              {faNumber(businesses.length)} کسب‌وکار
            </Badge>
          ) : null}
        </div>

        {listError ? (
          <Alert variant="destructive" title="خطا در دریافت کسب‌وکارها">
            {listError}
          </Alert>
        ) : null}
        {actionError ? (
          <Alert variant="destructive" title="تغییر وضعیت ناموفق بود">
            {actionError}
          </Alert>
        ) : null}

        {businesses === null && !listError ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-40 rounded-surface" />
            <Skeleton className="h-40 rounded-surface" />
          </div>
        ) : null}

        {businesses && businesses.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="هنوز کسب‌وکاری نساخته‌اید"
            description="اولین کسب‌وکار خود را بسازید تا کارت ویزیت، بیولینک و صفحه اختصاصی آن فعال شود."
            action={
              <Link href="/dashboard/businesses/new" className={buttonClasses('default', 'md')}>
                <Plus className="size-4" aria-hidden />
                ساخت کسب‌وکار
              </Link>
            }
          />
        ) : null}

        {businesses && businesses.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {businesses.map((business) => (
              <Card key={business.id} className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold">{business.name}</h3>
                    <p className="line-clamp-1 text-sm text-muted-foreground">
                      {business.tagline ?? 'بدون شعار'}
                    </p>
                  </div>
                  <Badge
                    className={`shrink-0 rounded-full px-2 py-1 ${statusClass(business.status)}`}
                  >
                    {STATUS_LABELS[business.status]}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {business.city ? (
                    <span className="rounded-full bg-secondary px-2 py-1">
                      {business.city.name}
                    </span>
                  ) : null}
                  {business.category ? (
                    <span className="rounded-full bg-secondary px-2 py-1">
                      {business.category.name}
                    </span>
                  ) : null}
                  <span className="rounded-full bg-secondary px-2 py-1" dir="ltr">
                    /b/{business.slug}
                  </span>
                </div>
                {business.reviewNote ? (
                  <p className="rounded-control border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    یادداشت بررسی: {business.reviewNote}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href={`/dashboard/businesses/${business.id}`}
                    className={buttonClasses('default', 'sm')}
                  >
                    مدیریت
                  </Link>
                  <Link
                    href={`/dashboard/businesses/${business.id}/boost`}
                    className={buttonClasses('outline', 'sm')}
                  >
                    <Rocket className="size-4" aria-hidden />
                    افزایش بازدید
                  </Link>
                  {business.status === 'PUBLISHED' ? (
                    <Link href={`/b/${business.slug}`} className={buttonClasses('outline', 'sm')}>
                      مشاهده صفحه
                      <ArrowLeft className="size-4" aria-hidden />
                    </Link>
                  ) : null}
                  {business.status !== 'SUSPENDED' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleDisplay(business)}
                      disabled={togglingId === business.id}
                    >
                      {togglingId === business.id
                        ? 'در حال اعمال…'
                        : business.status === 'PUBLISHED'
                          ? 'غیرفعال‌سازی نمایش'
                          : business.status === 'PENDING_REVIEW'
                            ? 'لغو درخواست انتشار'
                            : 'ارسال برای تأیید'}
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}

function statusClass(status: BusinessStatus): string {
  if (status === 'PUBLISHED') {
    return 'bg-success/10 text-success';
  }
  if (status === 'PENDING_REVIEW') {
    return 'bg-warning/10 text-warning';
  }
  if (status === 'REJECTED') {
    return 'bg-destructive/10 text-destructive';
  }
  if (status === 'SUSPENDED') {
    return 'bg-destructive/10 text-destructive';
  }
  return 'bg-secondary text-muted-foreground';
}

function QuickLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="focus-ring group flex items-start gap-3 rounded-surface border-line border-border bg-card p-4 shadow-surface transition-colors hover:border-brand/40 hover:bg-accent/40"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-brand/10 text-brand transition-colors group-hover:bg-brand/15">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 space-y-1">
        <span className="block font-bold">{title}</span>
        <span className="block text-xs leading-5 text-muted-foreground">{description}</span>
      </span>
    </Link>
  );
}
