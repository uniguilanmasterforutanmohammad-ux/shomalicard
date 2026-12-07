'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Ban,
  BriefcaseBusiness,
  CreditCard,
  MessageSquare,
  Phone,
  ReceiptText,
  ShieldCheck,
  Star,
  Ticket,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AdminUserDetail } from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminLoading } from '@/components/admin-loading';

const PURPOSE_LABELS = {
  PLAN_UPGRADE: 'ارتقای اشتراک',
  PLAN_RENEW: 'تمدید اشتراک',
  BOOST: 'افزایش بازدید',
  VERIFICATION: 'احراز هویت',
  ASSET_INQUIRY: 'استعلام شماره/کارت',
  WALLET_TOPUP: 'شارژ کیف پول',
} as const;

const PAYMENT_STATUS_LABELS = {
  PENDING: 'در انتظار',
  PAID: 'پرداخت‌شده',
  FAILED: 'ناموفق',
  CANCELED: 'لغوشده',
} as const;

const SUBSCRIPTION_STATUS_LABELS = {
  TRIALING: 'آزمایشی',
  ACTIVE: 'فعال',
  PAST_DUE: 'معوق',
  CANCELED: 'لغوشده',
  EXPIRED: 'منقضی',
} as const;

const BUSINESS_STATUS_LABELS = {
  DRAFT: 'پیش‌نویس',
  PENDING_REVIEW: 'در انتظار تأیید',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
  SUSPENDED: 'تعلیق‌شده',
} as const;

const TICKET_STATUS_LABELS = {
  OPEN: 'باز',
  PENDING: 'در انتظار پاسخ',
  RESOLVED: 'حل‌شده',
  CLOSED: 'بسته',
} as const;

const TICKET_PRIORITY_LABELS = {
  LOW: 'کم',
  NORMAL: 'عادی',
  HIGH: 'زیاد',
  URGENT: 'فوری',
} as const;

const REVIEW_STATUS_LABELS = {
  PENDING: 'در انتظار تأیید',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
} as const;

const USAGE_LABELS: Record<string, string> = {
  CARD_VIEW: 'بازدید کارت ویزیت',
  BIOLINK_VIEW: 'بازدید بیولینک',
  PROFILE_VIEW: 'بازدید صفحه کسب‌وکار',
  CONTACT_CLICK: 'کلیک روی راه‌های تماس',
  REVIEW: 'ثبت نظر',
  PHOTO_UPLOAD: 'بارگذاری تصویر',
  SMS_OTP: 'کد پیامکی',
  EMAIL_OTP: 'کد ایمیلی',
};

const WALLET_TX_LABELS = {
  TOPUP: 'شارژ کیف پول',
  PAYMENT: 'پرداخت از کیف پول',
  REFUND: 'بازگشت وجه',
  ADJUSTMENT: 'تعدیل موجودی',
} as const;

const VERIFICATION_TYPE_LABELS = {
  WHITE_TICK: 'تیک سفید',
  BLUE_TICK: 'تیک آبی',
} as const;

const VERIFICATION_STATUS_LABELS = {
  DRAFT: 'در حال تکمیل',
  AWAITING_PAYMENT: 'در انتظار پرداخت',
  PAID: 'پرداخت‌شده',
  PROCESSING: 'در حال استعلام',
  COMPLETED: 'تکمیل‌شده',
  FAILED: 'ناموفق',
} as const;

const VERIFICATION_STEP_STATUS_LABELS = {
  PENDING: 'در انتظار',
  PROCESSING: 'در حال انجام',
  COMPLETED: 'موفق',
  FAILED: 'ناموفق',
  SKIPPED: 'ردشده',
} as const;

const ASSET_INQUIRY_KIND_LABELS = {
  PHONE: 'استعلام شماره موبایل',
  BANK_CARD: 'استعلام کارت بانکی',
} as const;

export default function AdminUserDetailPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const session = useSession();
  const [data, setData] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'active' | 'role' | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api.adminUser(id));
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'دریافت اطلاعات ناموفق بود.');
    }
  }, [id]);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN' || !id) return;
    void load();
  }, [session, id, load]);

  async function toggleActive() {
    if (!data) return;
    const next = !data.user.isActive;
    if (!window.confirm(next ? 'دسترسی این کاربر فعال شود؟' : 'دسترسی این کاربر غیرفعال شود؟')) {
      return;
    }
    setBusy('active');
    setError(null);
    setNotice(null);
    try {
      await api.adminUpdateUser(id, { isActive: next });
      setNotice(next ? 'حساب کاربری فعال شد.' : 'حساب کاربری غیرفعال شد.');
      await load();
    } catch (updateError) {
      setError(messageOf(updateError));
    } finally {
      setBusy(null);
    }
  }

  async function toggleRole() {
    if (!data) return;
    const next = data.user.role === 'ADMIN' ? 'USER' : 'ADMIN';
    const question =
      next === 'ADMIN'
        ? 'این کاربر به مدیر پلتفرم ارتقا یابد؟'
        : 'دسترسی مدیریت این کاربر گرفته شود؟';
    if (!window.confirm(question)) return;
    setBusy('role');
    setError(null);
    setNotice(null);
    try {
      await api.adminUpdateUser(id, { role: next });
      setNotice(
        next === 'ADMIN' ? 'نقش کاربر به مدیر تغییر کرد.' : 'نقش کاربر به کاربر عادی تغییر کرد.',
      );
      await load();
    } catch (updateError) {
      setError(messageOf(updateError));
    } finally {
      setBusy(null);
    }
  }

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" aria-hidden />
          بازگشت به فهرست کاربران
        </Link>
        {data ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold">
                {data.user.displayName ?? data.user.email ?? data.user.phone ?? 'کاربر بدون نام'}
              </h1>
              {data.user.role === 'ADMIN' ? (
                <Badge className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-brand">
                  <ShieldCheck className="size-3" aria-hidden />
                  مدیر
                </Badge>
              ) : null}
              <Badge
                className={`rounded-full px-2 py-0.5 ${
                  data.user.isActive
                    ? 'bg-success/10 text-success'
                    : 'bg-destructive/10 text-destructive'
                }`}
              >
                {data.user.isActive ? 'فعال' : 'غیرفعال'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {data.user.email ? <span dir="ltr">{data.user.email}</span> : null}
              {data.user.email && data.user.phone ? ' · ' : null}
              {data.user.phone ? <span dir="ltr">{data.user.phone}</span> : null}
              {' · '}عضویت از {new Date(data.user.createdAt).toLocaleDateString('fa-IR')}
              {data.stats.lastLoginAt
                ? ` · آخرین ورود ${new Date(data.stats.lastLoginAt).toLocaleDateString('fa-IR')}`
                : null}
            </p>
          </>
        ) : (
          <h1 className="text-2xl font-extrabold">پروفایل کاربر</h1>
        )}
      </header>

      {error ? (
        <Alert variant="destructive" title="عملیات ناموفق بود" role="alert">
          {error}
        </Alert>
      ) : null}
      {notice ? <Alert variant="success" title={notice} /> : null}

      {!data && !error ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-surface" />
          <Skeleton className="h-40 rounded-surface" />
        </div>
      ) : null}

      {data ? (
        <>
          <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-sm">
              <p className="font-semibold">مدیریت دسترسی</p>
              <p className="text-xs text-muted-foreground">
                غیرفعال کردن حساب همه نشست‌های فعال کاربر را می‌بندد.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={toggleActive} disabled={busy !== null}>
                {data.user.isActive ? (
                  <Ban className="size-4" aria-hidden />
                ) : (
                  <UserCheck className="size-4" aria-hidden />
                )}
                {busy === 'active'
                  ? 'در حال اعمال…'
                  : data.user.isActive
                    ? 'غیرفعال کردن حساب'
                    : 'فعال کردن حساب'}
              </Button>
              <Button variant="outline" size="sm" onClick={toggleRole} disabled={busy !== null}>
                <ShieldCheck className="size-4" aria-hidden />
                {busy === 'role'
                  ? 'در حال اعمال…'
                  : data.user.role === 'ADMIN'
                    ? 'تبدیل به کاربر عادی'
                    : 'ارتقا به مدیر'}
              </Button>
              <Link href="/admin/subscriptions" className={buttonClasses('outline', 'sm')}>
                <CreditCard className="size-4" aria-hidden />
                مدیریت اشتراک
              </Link>
            </div>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="کسب‌وکارها"
              value={faNumber(data.stats.businesses)}
              hint={`${faNumber(data.stats.publishedBusinesses)} منتشرشده`}
            />
            <Stat
              label="اشتراک‌ها"
              value={faNumber(data.stats.subscriptions)}
              hint={`${faNumber(data.stats.activeBoosts)} بوست فعال`}
            />
            <Stat
              label="مجموع پرداخت موفق"
              value={formatToman(data.stats.totalPaidToman)}
              hint={`${faNumber(data.stats.paidPayments)} از ${faNumber(data.stats.payments)} پرداخت`}
            />
            <Stat label="فاکتورها" value={faNumber(data.stats.invoices)} hint="صادرشده" />
            <Stat
              label="تیکت‌ها"
              value={faNumber(data.stats.tickets)}
              hint={`${faNumber(data.stats.openTickets)} باز یا در انتظار`}
            />
            <Stat label="نظرات" value={faNumber(data.stats.reviews)} hint="ثبت‌شده توسط کاربر" />
            <Stat
              label="اعلان‌ها"
              value={faNumber(data.stats.notifications)}
              hint={`${faNumber(data.stats.unreadNotifications)} خوانده‌نشده`}
            />
            <Stat
              label="نشست‌ها"
              value={faNumber(data.stats.sessions)}
              hint={`${faNumber(data.stats.usageRecords)} رکورد مصرف`}
            />
            <Stat
              label="درخواست‌های احراز هویت"
              value={faNumber(data.stats.verificationRequests)}
              hint={`${faNumber(data.stats.inquiryResults)} نتیجه استعلام`}
            />
            <Stat
              label="موجودی کیف پول"
              value={formatToman(data.wallet.balanceToman)}
              hint={`${faNumber(data.wallet.transactions.length)} تراکنش اخیر`}
            />
            <Stat
              label="شماره‌های تأییدشده"
              value={faNumber(data.phones.length)}
              hint="ثبت‌شده در پروفایل"
            />
            <Stat
              label="کارت‌های بانکی"
              value={faNumber(data.bankCards.length)}
              hint="ثبت‌شده در پروفایل"
            />
          </div>

          <Section icon={<Wallet className="size-4" aria-hidden />} title="کیف پول">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-secondary/30 px-4 py-3">
              <span className="text-sm text-muted-foreground">موجودی فعلی</span>
              <span className="text-lg font-bold">{formatToman(data.wallet.balanceToman)}</span>
            </div>
            {data.wallet.transactions.length === 0 ? (
              <EmptyState icon={Wallet} title="تراکنشی برای کیف پول ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.wallet.transactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{WALLET_TX_LABELS[tx.type]}</span>
                        <Badge
                          className={`rounded-full px-2 py-0.5 ${
                            tx.amountToman >= 0
                              ? 'bg-success/10 text-success'
                              : 'bg-destructive/10 text-destructive'
                          }`}
                          dir="ltr"
                        >
                          {tx.amountToman >= 0 ? '+' : '−'}
                          {formatToman(Math.abs(tx.amountToman))}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(tx.createdAt).toLocaleString('fa-IR')}
                        {tx.description ? ` · ${tx.description}` : ''}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      مانده: {formatToman(tx.balanceAfterToman)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<Phone className="size-4" aria-hidden />} title="شماره‌های تأییدشده">
            {data.phones.length === 0 ? (
              <EmptyState icon={Phone} title="شماره‌ای در پروفایل ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.phones.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="font-semibold" dir="ltr">
                      {row.phone}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {row.label ? `${row.label} · ` : ''}
                      تأیید {new Date(row.verifiedAt).toLocaleDateString('fa-IR')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<CreditCard className="size-4" aria-hidden />} title="کارت‌های بانکی">
            {data.bankCards.length === 0 ? (
              <EmptyState icon={CreditCard} title="کارتی در پروفایل ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.bankCards.map((card) => (
                  <li key={card.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold" dir="ltr">
                        {card.cardNumber}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        تأیید {new Date(card.verifiedAt).toLocaleDateString('fa-IR')}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[card.bankName, card.holderName].filter(Boolean).join(' · ') || '—'}
                    </p>
                    {card.sheba ? (
                      <p className="text-xs text-muted-foreground" dir="ltr">
                        {card.sheba}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<BriefcaseBusiness className="size-4" aria-hidden />} title="کسب‌وکارها">
            {data.businesses.length === 0 ? (
              <EmptyState icon={BriefcaseBusiness} title="کسب‌وکاری ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.businesses.map((business) => (
                  <li
                    key={business.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/b/${business.slug}`}
                          className="font-semibold hover:text-brand"
                        >
                          {business.name}
                        </Link>
                        <Badge className="rounded-full bg-secondary px-2 py-0.5">
                          {BUSINESS_STATUS_LABELS[business.status]}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {[business.city?.name, business.category?.name]
                          .filter(Boolean)
                          .join(' · ') || 'بدون شهر و دسته‌بندی'}
                        {' · '}
                        {faNumber(business._count.media)} رسانه ·{' '}
                        {faNumber(business._count.reviews)} نظر · {faNumber(business._count.boosts)}{' '}
                        بوست
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground" dir="ltr">
                      {business.slug}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<CreditCard className="size-4" aria-hidden />} title="اشتراک‌ها">
            {data.subscriptions.length === 0 ? (
              <EmptyState icon={CreditCard} title="اشتراکی ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.subscriptions.map((subscription) => (
                  <li
                    key={subscription.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{subscription.plan.name}</span>
                        <Badge className="rounded-full bg-secondary px-2 py-0.5">
                          {SUBSCRIPTION_STATUS_LABELS[subscription.status]}
                        </Badge>
                        {subscription.cancelAtPeriodEnd ? (
                          <Badge className="rounded-full bg-warning/10 px-2 py-0.5 text-warning">
                            لغو در پایان دوره
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(subscription.currentPeriodStart).toLocaleDateString('fa-IR')} تا{' '}
                        {new Date(subscription.currentPeriodEnd).toLocaleDateString('fa-IR')}
                      </p>
                    </div>
                    <span className="font-semibold">{formatToman(subscription.priceToman)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            icon={<ShieldCheck className="size-4" aria-hidden />}
            title="احراز هویت و استعلام‌ها"
          >
            {data.verificationRequests.length === 0 && data.inquiryResults.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="درخواست احراز هویتی ثبت نشده است." />
            ) : (
              <div className="space-y-4">
                {data.verificationRequests.map((request) => (
                  <div key={request.id} className="rounded-control border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {VERIFICATION_TYPE_LABELS[request.type]}
                        </span>
                        <Badge
                          className={`rounded-full px-2 py-0.5 ${
                            request.status === 'COMPLETED'
                              ? 'bg-success/10 text-success'
                              : request.status === 'FAILED'
                                ? 'bg-destructive/10 text-destructive'
                                : 'bg-secondary'
                          }`}
                        >
                          {VERIFICATION_STATUS_LABELS[request.status]}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(request.createdAt).toLocaleDateString('fa-IR')}
                        </span>
                      </div>
                      <Link
                        href={`/admin/users/${data.user.id}`}
                        className="text-xs text-muted-foreground"
                        dir="ltr"
                      >
                        {request.id.slice(0, 8)}
                      </Link>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs">
                      {request.steps.map((step) => (
                        <li
                          key={step.id}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>
                            {step.inquiryService.title}{' '}
                            <span className="text-muted-foreground">
                              ({step.inquiryService.provider === 'API_IR' ? 'API.ir' : 'زحل'})
                            </span>
                          </span>
                          <span
                            className={
                              step.status === 'COMPLETED'
                                ? 'text-success'
                                : step.status === 'FAILED'
                                  ? 'text-destructive'
                                  : 'text-muted-foreground'
                            }
                          >
                            {VERIFICATION_STEP_STATUS_LABELS[step.status]}
                            {step.failureKind === 'REJECTED'
                              ? ' — داده نامعتبر'
                              : step.failureKind === 'TECHNICAL'
                                ? ' — خطای سرویس'
                                : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {request.steps.some((step) => step.error) ? (
                      <p className="mt-2 text-xs text-destructive">
                        {request.steps.find((step) => step.error)?.error}
                      </p>
                    ) : null}
                  </div>
                ))}

                {data.inquiryResults.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold">نتایج استعلام‌های ذخیره‌شده</p>
                    <ul className="divide-y divide-border">
                      {data.inquiryResults.map((result) => (
                        <li key={result.id} className="space-y-2 py-3 text-xs first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex flex-wrap items-center gap-2 font-medium">
                              {result.inquiryService.title}
                              <Badge className="rounded-full bg-secondary px-2 py-0.5">
                                تلاش {faNumber(result.attempt)}
                              </Badge>
                            </span>
                            <span className={result.success ? 'text-success' : 'text-destructive'}>
                              {result.success ? 'موفق' : 'ناموفق'}
                            </span>
                          </div>
                          <p className="text-muted-foreground">
                            {new Date(result.createdAt).toLocaleDateString('fa-IR')}
                            {result.failureKind === 'REJECTED'
                              ? ' · عدم تطبیق اطلاعات'
                              : result.failureKind === 'TECHNICAL'
                                ? ' · خطای سرویس'
                                : ''}
                            {result.error ? ` · ${result.error}` : ''}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <details className="rounded-control bg-secondary/40 p-2">
                              <summary className="cursor-pointer font-semibold">
                                اطلاعات ارسالی
                              </summary>
                              <pre
                                dir="ltr"
                                className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all text-[11px] leading-5"
                              >
                                {formatJson(result.input)}
                              </pre>
                            </details>
                            <details className="rounded-control bg-secondary/40 p-2">
                              <summary className="cursor-pointer font-semibold">
                                پاسخ سامانه
                              </summary>
                              <pre
                                dir="ltr"
                                className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all text-[11px] leading-5"
                              >
                                {formatJson(result.result)}
                              </pre>
                            </details>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </Section>

          <Section
            icon={<ShieldCheck className="size-4" aria-hidden />}
            title="استعلام شماره و کارت"
          >
            {data.assetInquiries.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="استعلام مستقل ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.assetInquiries.map((inquiry) => (
                  <li key={inquiry.id} className="space-y-2 py-3 text-xs first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {ASSET_INQUIRY_KIND_LABELS[inquiry.kind]}
                        <span className="font-normal text-muted-foreground" dir="ltr">
                          {inquiry.phone ?? inquiry.cardNumber ?? ''}
                        </span>
                        <Badge
                          className={`rounded-full px-2 py-0.5 ${
                            inquiry.status === 'COMPLETED'
                              ? 'bg-success/10 text-success'
                              : inquiry.status === 'FAILED'
                                ? 'bg-destructive/10 text-destructive'
                                : 'bg-secondary'
                          }`}
                        >
                          {VERIFICATION_STATUS_LABELS[inquiry.status]}
                        </Badge>
                      </span>
                      <span className="font-semibold">{formatToman(inquiry.priceToman)}</span>
                    </div>
                    <p className="text-muted-foreground">
                      {new Date(inquiry.createdAt).toLocaleDateString('fa-IR')}
                      {inquiry.payment
                        ? ` · پرداخت: ${PAYMENT_STATUS_LABELS[inquiry.payment.status]}`
                        : ''}
                      {inquiry.error ? ` · ${inquiry.error}` : ''}
                    </p>
                    {inquiry.result ? (
                      <details className="rounded-control bg-secondary/40 p-2">
                        <summary className="cursor-pointer font-semibold">پاسخ سامانه</summary>
                        <pre
                          dir="ltr"
                          className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all text-[11px] leading-5"
                        >
                          {formatJson(inquiry.result)}
                        </pre>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<ReceiptText className="size-4" aria-hidden />} title="پرداخت‌ها">
            {data.payments.length === 0 ? (
              <EmptyState icon={ReceiptText} title="پرداختی ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{PURPOSE_LABELS[payment.purpose]}</span>
                        <Badge
                          className={`rounded-full px-2 py-0.5 ${
                            payment.status === 'PAID'
                              ? 'bg-success/10 text-success'
                              : payment.status === 'PENDING'
                                ? 'bg-warning/10 text-warning'
                                : 'bg-destructive/10 text-destructive'
                          }`}
                        >
                          {PAYMENT_STATUS_LABELS[payment.status]}
                        </Badge>
                        {payment.plan ? (
                          <span className="text-xs text-muted-foreground">{payment.plan.name}</span>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(payment.createdAt).toLocaleDateString('fa-IR')}
                        {payment.invoice ? (
                          <>
                            {' · '}
                            <Link
                              href={`/admin/invoices/${payment.invoice.id}`}
                              className="font-semibold text-brand hover:underline"
                              dir="ltr"
                            >
                              {payment.invoice.number}
                            </Link>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <span className="font-semibold">{formatToman(payment.amountToman)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<ReceiptText className="size-4" aria-hidden />} title="فاکتورها">
            {data.invoices.length === 0 ? (
              <EmptyState icon={ReceiptText} title="فاکتوری صادر نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.invoices.map((invoice) => (
                  <li key={invoice.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      href={`/admin/invoices/${invoice.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 hover:text-brand"
                    >
                      <span className="space-y-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold" dir="ltr">
                            {invoice.number}
                          </span>
                          <Badge className="rounded-full bg-secondary px-2 py-0.5">
                            {PURPOSE_LABELS[invoice.purpose]}
                          </Badge>
                          {invoice.status === 'VOID' ? (
                            <Badge className="rounded-full bg-destructive/10 px-2 py-0.5 text-destructive">
                              باطل‌شده
                            </Badge>
                          ) : null}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {invoice.title} · {new Date(invoice.issuedAt).toLocaleDateString('fa-IR')}
                        </span>
                      </span>
                      <span className="font-semibold">{formatToman(invoice.totalToman)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<Ticket className="size-4" aria-hidden />} title="تیکت‌های پشتیبانی">
            {data.tickets.length === 0 ? (
              <EmptyState icon={Ticket} title="تیکتی ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.tickets.map((ticket) => (
                  <li key={ticket.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      href={`/admin/tickets?ticket=${ticket.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 hover:text-brand"
                    >
                      <span className="space-y-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{ticket.subject}</span>
                          <Badge className="rounded-full bg-secondary px-2 py-0.5">
                            {TICKET_STATUS_LABELS[ticket.status]}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            اولویت {TICKET_PRIORITY_LABELS[ticket.priority]}
                          </span>
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {faNumber(ticket._count.messages)} پیام · آخرین فعالیت{' '}
                          {new Date(ticket.lastMessageAt).toLocaleDateString('fa-IR')}
                        </span>
                      </span>
                      <ArrowLeft className="size-4 text-brand" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<Star className="size-4" aria-hidden />} title="نظرات ثبت‌شده">
            {data.reviews.length === 0 ? (
              <EmptyState icon={Star} title="نظری ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.reviews.map((review) => (
                  <li key={review.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/b/${review.business.slug}`}
                        className="font-semibold hover:text-brand"
                      >
                        {review.business.name}
                      </Link>
                      <Badge className="rounded-full bg-secondary px-2 py-0.5">
                        {REVIEW_STATUS_LABELS[review.status]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        امتیاز {faNumber(review.rating)} از ۵
                      </span>
                    </div>
                    {review.comment ? (
                      <p className="text-sm text-muted-foreground">{review.comment}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<MessageSquare className="size-4" aria-hidden />} title="گفتگوی زنده">
            {data.chat ? (
              <Link
                href={`/admin/chat?conversation=${data.chat.id}`}
                className="flex flex-wrap items-center justify-between gap-2 hover:text-brand"
              >
                <span className="space-y-1">
                  <span className="block font-semibold">
                    {faNumber(data.chat._count.messages)} پیام در گفتگو
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {data.chat.lastMessagePreview ?? 'بدون پیش‌نمایش'} ·{' '}
                    {new Date(data.chat.lastMessageAt).toLocaleDateString('fa-IR')}
                  </span>
                </span>
                <ArrowLeft className="size-4 text-brand" aria-hidden />
              </Link>
            ) : (
              <EmptyState icon={MessageSquare} title="گفتگویی آغاز نشده است." />
            )}
          </Section>

          <Section icon={<Users className="size-4" aria-hidden />} title="مصرف و بازدید">
            {data.usage.length === 0 ? (
              <EmptyState icon={Users} title="رکورد مصرفی ثبت نشده است." />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.usage.map((row) => (
                  <div
                    key={row.metric}
                    className="flex items-center justify-between rounded-control border border-border px-3 py-2 text-sm"
                  >
                    <span className="text-muted-foreground">
                      {USAGE_LABELS[row.metric] ?? row.metric}
                    </span>
                    <span className="font-semibold">{faNumber(row.quantity)}</span>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section icon={<BadgeCheck className="size-4" aria-hidden />} title="نشست‌های ورود">
            {data.sessions.length === 0 ? (
              <EmptyState icon={BadgeCheck} title="نشستی ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.sessions.map((sessionRow) => {
                  const expired = new Date(sessionRow.expiresAt) < new Date();
                  return (
                    <li
                      key={sessionRow.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm" dir="ltr">
                          {sessionRow.userAgent ?? 'دستگاه ناشناس'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {sessionRow.ip ? <span dir="ltr">{sessionRow.ip}</span> : 'IP نامشخص'}
                          {' · '}
                          {new Date(sessionRow.createdAt).toLocaleDateString('fa-IR')}
                        </p>
                      </div>
                      <Badge
                        className={`rounded-full px-2 py-0.5 ${
                          sessionRow.revokedAt || expired
                            ? 'bg-secondary text-muted-foreground'
                            : 'bg-success/10 text-success'
                        }`}
                      >
                        {sessionRow.revokedAt ? 'بسته‌شده' : expired ? 'منقضی' : 'فعال'}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Section icon={<BadgeCheck className="size-4" aria-hidden />} title="آخرین اعلان‌ها">
            {data.notifications.length === 0 ? (
              <EmptyState icon={BadgeCheck} title="اعلانی ثبت نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {data.notifications.map((notification) => (
                  <li
                    key={notification.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-medium">{notification.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(notification.createdAt).toLocaleDateString('fa-IR')}
                      </p>
                    </div>
                    <Badge
                      className={`rounded-full px-2 py-0.5 ${
                        notification.readAt
                          ? 'bg-secondary text-muted-foreground'
                          : 'bg-warning/10 text-warning'
                      }`}
                    >
                      {notification.readAt ? 'خوانده‌شده' : 'خوانده‌نشده'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      ) : null}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="space-y-1 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card className="space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-bold">
        <span className="grid size-8 place-items-center rounded-control bg-brand/10 text-brand">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </Card>
  );
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'خطای نامشخصی رخ داد.';
}

function formatJson(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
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
      <h1 className="text-xl font-bold">دسترسی ندارید</h1>
      <p className="text-sm text-muted-foreground">این بخش فقط برای مدیران پلتفرم است.</p>
      <Link href="/dashboard" className={buttonClasses('outline', 'md')}>
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
