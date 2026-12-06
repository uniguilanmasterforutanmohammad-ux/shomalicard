'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  ImageIcon,
  Link2,
  Phone,
  ShieldAlert,
  Sparkles,
  UserRound,
  XCircle,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AdminBusinessDetail, BusinessStatus } from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminLoading } from '@/components/admin-loading';

const STATUS_LABELS: Record<BusinessStatus, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING_REVIEW: 'در انتظار تأیید',
  PUBLISHED: 'منتشرشده',
  REJECTED: 'ردشده',
  SUSPENDED: 'تعلیق‌شده',
};

export default function AdminBusinessDetailPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const session = useSession();
  const [business, setBusiness] = useState<AdminBusinessDetail | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'approve' | 'reject' | 'suspend' | null>(null);

  const load = useCallback(async () => {
    try {
      const detail = await api.adminBusiness(id);
      setBusiness(detail);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'دریافت اطلاعات ناموفق بود.');
    }
  }, [id]);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN' || !id) return;
    void load();
  }, [session, id, load]);

  async function approve() {
    if (!window.confirm('این کسب‌وکار تأیید و منتشر شود؟')) return;
    setBusy('approve');
    setError(null);
    setNotice(null);
    try {
      await api.approveBusiness(id);
      setNotice('کسب‌وکار تأیید و منتشر شد.');
      await load();
    } catch (actionError) {
      setError(messageOf(actionError));
    } finally {
      setBusy(null);
    }
  }

  async function reject() {
    const trimmed = note.trim();
    if (trimmed.length < 3) {
      setError('برای رد کسب‌وکار، دلیل بررسی را بنویسید.');
      return;
    }
    if (!window.confirm('این کسب‌وکار رد شود؟ یادداشت برای مالک نمایش داده می‌شود.')) return;
    setBusy('reject');
    setError(null);
    setNotice(null);
    try {
      await api.rejectBusiness(id, trimmed);
      setNotice('کسب‌وکار رد شد و یادداشت برای مالک ثبت شد.');
      setNote('');
      await load();
    } catch (actionError) {
      setError(messageOf(actionError));
    } finally {
      setBusy(null);
    }
  }

  async function suspend() {
    if (!window.confirm('این کسب‌وکار تعلیق شود و از دسترس عمومی خارج شود؟')) return;
    setBusy('suspend');
    setError(null);
    setNotice(null);
    try {
      await api.suspendBusiness(id, note.trim() || undefined);
      setNotice('کسب‌وکار تعلیق شد.');
      setNote('');
      await load();
    } catch (actionError) {
      setError(messageOf(actionError));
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
          href="/admin/businesses"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" aria-hidden />
          بازگشت به فهرست کسب‌وکارها
        </Link>
        {business ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold">{business.name}</h1>
              <Badge className={`rounded-full px-2 py-0.5 ${statusClass(business.status)}`}>
                {STATUS_LABELS[business.status]}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              <span dir="ltr">/b/{business.slug}</span>
              {' · '}
              {[business.city?.name, business.category?.name].filter(Boolean).join(' · ') ||
                'بدون شهر و دسته‌بندی'}
              {' · '}ثبت {new Date(business.createdAt).toLocaleDateString('fa-IR')}
            </p>
          </>
        ) : (
          <h1 className="text-2xl font-extrabold">بررسی کسب‌وکار</h1>
        )}
      </header>

      {error ? (
        <Alert variant="destructive" title="عملیات ناموفق بود" role="alert">
          {error}
        </Alert>
      ) : null}
      {notice ? <Alert variant="success" title={notice} /> : null}

      {!business && !error ? (
        <div className="space-y-3">
          <Skeleton className="h-32 rounded-surface" />
          <Skeleton className="h-48 rounded-surface" />
        </div>
      ) : null}

      {business ? (
        <>
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-bold">
                <span className="grid size-8 place-items-center rounded-control bg-brand/10 text-brand">
                  <ShieldAlert className="size-4" aria-hidden />
                </span>
                تصمیم بررسی
              </h2>
              <Link
                href={`/admin/users/${business.owner.id}`}
                className={buttonClasses('outline', 'sm')}
              >
                <UserRound className="size-4" aria-hidden />
                پروفایل مالک
              </Link>
            </div>
            <p className="text-sm text-muted-foreground">
              مالک:{' '}
              {business.owner.displayName ??
                business.owner.email ??
                business.owner.phone ??
                'بدون نام'}
              {business.owner.email ? (
                <>
                  {' · '}
                  <span dir="ltr">{business.owner.email}</span>
                </>
              ) : null}
            </p>
            {business.reviewNote ? (
              <Alert variant="destructive" title="یادداشت بررسی فعلی">
                {business.reviewNote}
              </Alert>
            ) : null}
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="یادداشت بررسی برای مالک (برای رد الزامی است)"
              aria-label="یادداشت بررسی"
              rows={3}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="brand" onClick={approve} disabled={busy !== null}>
                <CheckCircle2 className="size-4" aria-hidden />
                {busy === 'approve' ? 'در حال تأیید…' : 'تأیید و انتشار'}
              </Button>
              <Button variant="destructive" onClick={reject} disabled={busy !== null}>
                <XCircle className="size-4" aria-hidden />
                {busy === 'reject' ? 'در حال رد…' : 'رد کسب‌وکار'}
              </Button>
              <Button variant="outline" onClick={suspend} disabled={busy !== null}>
                <ShieldAlert className="size-4" aria-hidden />
                {busy === 'suspend' ? 'در حال تعلیق…' : 'تعلیق'}
              </Button>
              {business.status === 'PUBLISHED' ? (
                <Link href={`/b/${business.slug}`} className={buttonClasses('ghost', 'md')}>
                  <ExternalLink className="size-4" aria-hidden />
                  مشاهده صفحه عمومی
                </Link>
              ) : null}
            </div>
          </Card>

          <Section
            icon={<BriefcaseBusiness className="size-4" aria-hidden />}
            title="اطلاعات کسب‌وکار"
          >
            <dl className="grid gap-3 sm:grid-cols-2">
              <Info label="نام" value={business.name} />
              <Info label="شعار" value={business.tagline ?? '—'} />
              <Info label="شهر" value={business.city?.name ?? '—'} />
              <Info label="دسته‌بندی" value={business.category?.name ?? '—'} />
            </dl>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">توضیحات</p>
              <p className="text-sm leading-6">{business.description ?? '—'}</p>
            </div>
          </Section>

          <Section icon={<UserRound className="size-4" aria-hidden />} title="کارت ویزیت">
            {business.card ? (
              <>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <Info label="عنوان" value={business.card.headline ?? '—'} />
                  <Info
                    label="تلفن"
                    value={
                      business.card.phones?.length
                        ? business.card.phones.join(' · ')
                        : (business.card.phone ?? '—')
                    }
                    ltr
                  />
                  <Info label="واتساپ" value={business.card.whatsapp ?? '—'} ltr />
                  <Info label="وب‌سایت" value={business.card.website ?? '—'} ltr />
                  <Info label="ایمیل" value={business.card.email ?? '—'} ltr />
                  <Info label="آدرس" value={business.card.address ?? '—'} />
                  <Info label="بانک" value={business.card.bankName ?? '—'} />
                  <Info label="شماره کارت" value={business.card.bankCardNumber ?? '—'} ltr />
                  <Info label="صاحب کارت" value={business.card.bankCardHolder ?? '—'} />
                  <Info label="شبا" value={business.card.bankSheba ?? '—'} ltr />
                  <Info label="وضعیت" value={business.card.isActive ? 'فعال' : 'غیرفعال'} />
                </dl>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">درباره</p>
                  <p className="text-sm leading-6">{business.card.about ?? '—'}</p>
                </div>
                <LinksList links={business.card.socialLinks} />
              </>
            ) : (
              <EmptyState icon={UserRound} title="کارت ویزیتی ثبت نشده است." />
            )}
          </Section>

          <Section
            icon={<Phone className="size-4" aria-hidden />}
            title="شماره‌ها و کارت‌های کاربر"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-secondary/30 px-4 py-3">
              <span className="text-sm text-muted-foreground">موجودی کیف پول کاربر</span>
              <span className="font-bold">
                {formatToman(business.owner.wallet?.balanceToman ?? 0)}
              </span>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Phone className="size-4 text-brand" aria-hidden />
                شماره‌های تأییدشده پروفایل
              </p>
              {business.owner.phones.length === 0 ? (
                <p className="text-xs text-muted-foreground">شماره‌ای در پروفایل ثبت نشده است.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {business.owner.phones.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                    >
                      <span className="font-medium" dir="ltr">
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
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <CreditCard className="size-4 text-brand" aria-hidden />
                کارت‌های بانکی تأییدشده پروفایل
              </p>
              {business.owner.bankCards.length === 0 ? (
                <p className="text-xs text-muted-foreground">کارتی در پروفایل ثبت نشده است.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {business.owner.bankCards.map((card) => (
                    <li key={card.id} className="space-y-1 py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium" dir="ltr">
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
            </div>
          </Section>

          <Section icon={<Link2 className="size-4" aria-hidden />} title="بیولینک">
            {business.bioLink ? (
              <>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <Info label="عنوان" value={business.bioLink.title ?? '—'} />
                  <Info label="وضعیت" value={business.bioLink.isActive ? 'فعال' : 'غیرفعال'} />
                </dl>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">معرفی</p>
                  <p className="text-sm leading-6">{business.bioLink.bio ?? '—'}</p>
                </div>
                <LinksList links={business.bioLink.links} />
              </>
            ) : (
              <EmptyState icon={Link2} title="بیولینکی ثبت نشده است." />
            )}
          </Section>

          <Section icon={<Sparkles className="size-4" aria-hidden />} title="صفحه اختصاصی">
            {business.profile ? (
              <>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <Info label="تیتر صفحه" value={business.profile.headline ?? '—'} />
                  <Info
                    label="نمایش گالری"
                    value={business.profile.galleryEnabled ? 'فعال' : 'غیرفعال'}
                  />
                  <Info
                    label="نمایش نظرات"
                    value={business.profile.reviewsEnabled ? 'فعال' : 'غیرفعال'}
                  />
                  <Info
                    label="نمایش امتیاز"
                    value={business.profile.ratingEnabled ? 'فعال' : 'غیرفعال'}
                  />
                </dl>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">درباره کسب‌وکار</p>
                  <p className="text-sm leading-6">{business.profile.about ?? '—'}</p>
                </div>
              </>
            ) : (
              <EmptyState icon={Sparkles} title="صفحه اختصاصی ثبت نشده است." />
            )}
          </Section>

          <Section icon={<ImageIcon className="size-4" aria-hidden />} title="رسانه‌ها">
            {business.media.length === 0 ? (
              <EmptyState icon={ImageIcon} title="رسانه‌ای بارگذاری نشده است." />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {business.media.map((media) => (
                  <div key={media.id} className="space-y-1">
                    {media.url ? (
                      <a
                        href={media.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-control border border-border"
                      >
                        <img
                          src={media.url}
                          alt={media.kind}
                          className="aspect-square w-full object-cover"
                        />
                      </a>
                    ) : (
                      <div className="grid aspect-square place-items-center rounded-control border border-dashed border-input text-xs text-muted-foreground">
                        بدون تصویر
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">{media.kind}</p>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section icon={<CheckCircle2 className="size-4" aria-hidden />} title="نظرات منتشرشده">
            {business.reviews.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="نظری منتشر نشده است." />
            ) : (
              <ul className="divide-y divide-border">
                {business.reviews.map((review) => (
                  <li key={review.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-medium">
                      {review.authorName ?? 'کاربر'} · امتیاز {faNumber(review.rating)} از ۵
                    </p>
                    {review.comment ? (
                      <p className="text-sm text-muted-foreground">{review.comment}</p>
                    ) : null}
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

function Info({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium" dir={ltr ? 'ltr' : undefined}>
        {value}
      </dd>
    </div>
  );
}

function LinksList({ links }: { links: { label: string; url: string; type?: string | null }[] }) {
  if (links.length === 0) {
    return <p className="text-xs text-muted-foreground">لینکی ثبت نشده است.</p>;
  }
  return (
    <ul className="space-y-2">
      {links.map((link, index) => (
        <li key={`${link.url}-${index}`} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">{link.label}</span>
          {link.type ? (
            <Badge className="rounded-full bg-secondary px-2 py-0.5">{link.type}</Badge>
          ) : null}
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            className="truncate text-brand hover:underline"
            dir="ltr"
          >
            {link.url}
          </a>
        </li>
      ))}
    </ul>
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

function statusClass(status: BusinessStatus): string {
  if (status === 'PUBLISHED') return 'bg-success/10 text-success';
  if (status === 'PENDING_REVIEW') return 'bg-warning/10 text-warning';
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'bg-destructive/10 text-destructive';
  return 'bg-secondary text-muted-foreground';
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'خطای نامشخصی رخ داد.';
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
