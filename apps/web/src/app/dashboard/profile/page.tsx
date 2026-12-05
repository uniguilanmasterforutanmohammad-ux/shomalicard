'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Fingerprint,
  ShieldCheck,
  UserRound,
  XCircle,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { faNumber } from '@/lib/utils';
import { useSession } from '@/lib/use-session';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { buttonClasses } from '@/components/ui/button';
import { BankCardAssets, PhoneAssets } from '@/components/account-assets';
import type { InquiryProfile, InquiryResultItem } from '@/lib/types';

const PROVIDER_LABELS = {
  API_IR: 'API.ir',
  ZOHAL: 'زحل',
} as const;

const FAILURE_LABELS = {
  TECHNICAL: 'خطای سرویس استعلام',
  REJECTED: 'عدم تطبیق اطلاعات',
} as const;

function prettyJson(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export default function ProfilePage() {
  const session = useSession();
  const [results, setResults] = useState<InquiryResultItem[] | null>(null);
  const [profile, setProfile] = useState<InquiryProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;
    Promise.all([api.myInquiryResults(), api.myInquiryProfile()])
      .then(([items, identity]) => {
        if (cancelled) return;
        setResults(items);
        setProfile(identity);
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
          <h2 className="font-bold">شماره‌ها و کارت‌های تأییدشده</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            شماره‌های موبایل و کارت‌های بانکی که با استعلام تأیید شده‌اند در این بخش نگهداری
            می‌شوند.
          </p>
        </div>
        <PhoneAssets primaryPhone={user?.phone ?? null} />
        <BankCardAssets />
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <Fingerprint className="size-5 text-brand" aria-hidden />
          <div>
            <h2 className="font-bold">اطلاعات هویتی از استعلام</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              این اطلاعات از آخرین استعلام هویتی موفق شما استخراج شده است.
            </p>
          </div>
        </div>
        {!profile ? (
          results === null ? (
            <Skeleton className="h-28" />
          ) : (
            <EmptyState
              title="هنوز اطلاعات هویتی ثبت نشده"
              description="پس از انجام موفق استعلام کد ملی، نام، نام پدر، کد ملی و تاریخ تولد شما اینجا نمایش داده می‌شود."
            />
          )
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Info label="نام" value={profile.firstName} />
              <Info label="نام خانوادگی" value={profile.lastName} />
              <Info label="نام پدر" value={profile.fatherName} />
              <Info label="کد ملی" value={profile.nationalCode} ltr />
              <Info
                label="تاریخ تولد"
                value={profile.birthDate}
                icon={<CalendarDays className="size-4 text-muted-foreground" aria-hidden />}
              />
              <Info label="جنسیت" value={profile.genderLabel} />
              <Info
                label="وضعیت حیات"
                value={profile.alive === null ? null : profile.alive ? 'تأییدشده (زنده)' : 'نامشخص'}
              />
              <Info
                label="تطبیق اطلاعات"
                value={profile.matched === null ? null : profile.matched ? 'مطابق' : 'نامطابق'}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              منبع: {profile.sourceTitle} ({PROVIDER_LABELS[profile.provider] ?? '—'}){' · '}
              {new Date(profile.updatedAt).toLocaleDateString('fa-IR')}
            </p>
          </>
        )}
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-bold">لاگ استعلام‌های ثبت‌شده</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            هر تلاش استعلام به همراه اطلاعات ارسالی و پاسخ سامانه در این بخش نگهداری می‌شود.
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
          <ul className="space-y-3">
            {results.map((item) => (
              <li key={item.id} className="rounded-control border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.success ? (
                      <CheckCircle2 className="size-4 text-success" aria-hidden />
                    ) : (
                      <XCircle className="size-4 text-destructive" aria-hidden />
                    )}
                    <span className="font-semibold">{item.title}</span>
                    <Badge variant={item.success ? 'success' : 'destructive'}>
                      {item.success ? 'موفق' : 'ناموفق'}
                    </Badge>
                    {item.attempt > 1 ? (
                      <Badge variant="secondary">تلاش {faNumber(item.attempt)}</Badge>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {PROVIDER_LABELS[item.provider]} ·{' '}
                    {new Date(item.createdAt).toLocaleDateString('fa-IR')}
                  </span>
                </div>
                {item.error ? (
                  <p className="mt-2 text-xs text-destructive">
                    {item.failureKind ? `${FAILURE_LABELS[item.failureKind]}: ` : ''}
                    {item.error}
                  </p>
                ) : null}
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <details className="rounded-control bg-secondary/40 p-3 text-xs">
                    <summary className="cursor-pointer font-semibold">اطلاعات ارسالی</summary>
                    <pre
                      dir="ltr"
                      className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all text-[11px] leading-5"
                    >
                      {prettyJson(item.input)}
                    </pre>
                  </details>
                  <details className="rounded-control bg-secondary/40 p-3 text-xs">
                    <summary className="cursor-pointer font-semibold">پاسخ سامانه</summary>
                    <pre
                      dir="ltr"
                      className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all text-[11px] leading-5"
                    >
                      {prettyJson(item.result)}
                    </pre>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Info({
  label,
  value,
  ltr = false,
  icon,
}: {
  label: string;
  value: string | null;
  ltr?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-control border border-border px-3 py-2 text-sm">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-semibold" dir={ltr ? 'ltr' : undefined}>
        {value ?? '—'}
      </span>
    </div>
  );
}
