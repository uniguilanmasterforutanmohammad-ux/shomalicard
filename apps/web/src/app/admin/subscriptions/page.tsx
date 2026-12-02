'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AdminAccountSubscription, AdminPlan } from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { ArrowRight } from 'lucide-react';

const STATUS_LABELS: Record<string, string> = {
  TRIALING: 'آزمایشی',
  ACTIVE: 'فعال',
  PAST_DUE: 'معوق',
  CANCELED: 'لغوشده',
  EXPIRED: 'منقضی',
};

export default function AdminSubscriptionsPage() {
  const session = useSession();
  const [accounts, setAccounts] = useState<AdminAccountSubscription[] | null>(null);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void load();
  }, [session]);

  async function load() {
    try {
      const [accountRows, planRows] = await Promise.all([api.adminAccounts(), api.adminPlans()]);
      setAccounts(accountRows);
      setPlans(planRows.filter((plan) => plan.isActive));
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }

  async function assign(userId: string) {
    const planId = selected[userId];
    if (!planId) {
      setError('یک طرح انتخاب کنید.');
      return;
    }
    setBusyId(userId);
    setError(null);
    setNotice(null);
    try {
      await api.assignSubscription(userId, planId);
      setNotice('اشتراک جدید اعمال شد.');
      await load();
    } catch (assignError) {
      setError(messageOf(assignError));
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(userId: string) {
    if (!window.confirm('اشتراک فعال این حساب کاربری لغو شود؟')) return;
    setBusyId(userId);
    setError(null);
    setNotice(null);
    try {
      await api.cancelSubscription(userId);
      setNotice('اشتراک تا پایان دوره جاری لغو شد.');
      await load();
    } catch (cancelError) {
      setError(messageOf(cancelError));
    } finally {
      setBusyId(null);
    }
  }

  if (session.status === 'loading') {
    return <Loading />;
  }
  if (session.status === 'error') {
    return <LoginRequired message={session.message} />;
  }
  if (session.user.role !== 'ADMIN') {
    return <Forbidden />;
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">اشتراک حساب‌های کاربری</h1>
        <p className="text-sm text-muted-foreground">
          اشتراک به حساب کاربری (ایمیل یا موبایل) تعلق دارد و برای همه کسب‌وکارهای آن حساب اعمال
          می‌شود.
        </p>
      </header>

      {plans.length === 0 ? (
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
          هنوز طرح فعالی وجود ندارد. ابتدا از{' '}
          <Link href="/admin/plans" className="font-bold underline">
            صفحه طرح‌ها
          </Link>{' '}
          یک طرح بسازید.
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {accounts === null ? (
        <div className="card-surface grid min-h-32 place-items-center p-6 text-sm text-muted-foreground">
          در حال دریافت حساب‌ها…
        </div>
      ) : accounts.length === 0 ? (
        <div className="card-surface px-6 py-12 text-center text-sm text-muted-foreground">
          هنوز حساب کاربری دارای کسب‌وکار ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3">
          {accounts.map((account) => {
            const subscription = account.subscription;
            return (
              <article key={account.id} className="card-surface space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      {account.displayName ?? account.phone ?? account.email ?? 'کاربر'}
                    </p>
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {account.phone ?? account.email ?? account.id}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {faNumber(account.businessCount)} کسب‌وکار
                    </p>
                  </div>
                  {subscription ? (
                    <div className="text-start text-xs">
                      <p className="font-bold">{subscription.plan.name}</p>
                      <p className="text-muted-foreground">
                        {STATUS_LABELS[subscription.status] ?? subscription.status}
                        {subscription.cancelAtPeriodEnd ? ' · لغو در پایان دوره' : ''}
                      </p>
                      <p className="text-muted-foreground">
                        تا {new Date(subscription.currentPeriodEnd).toLocaleDateString('fa-IR')}
                      </p>
                    </div>
                  ) : (
                    <span className="rounded-full bg-secondary px-2 py-1 text-xs text-muted-foreground">
                      بدون اشتراک
                    </span>
                  )}
                </div>

                {account.businesses.length > 0 ? (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {account.businesses.map((business) => (
                      <Link
                        key={business.id}
                        href={`/b/${business.slug}`}
                        className="rounded-full bg-secondary px-2 py-1 text-muted-foreground transition hover:text-foreground"
                      >
                        {business.name}
                      </Link>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <select
                    value={selected[account.id] ?? subscription?.plan.id ?? ''}
                    onChange={(event) =>
                      setSelected({ ...selected, [account.id]: event.target.value })
                    }
                    className="focus-ring min-w-48 rounded-field border-line-field border-input bg-field shadow-field px-3 py-2 text-sm outline-none"
                  >
                    <option value="">انتخاب طرح…</option>
                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} — {formatToman(plan.priceToman)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => assign(account.id)}
                    disabled={busyId === account.id || plans.length === 0}
                    className="focus-ring rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                  >
                    اعمال طرح
                  </button>
                  {subscription && subscription.status !== 'CANCELED' ? (
                    <button
                      type="button"
                      onClick={() => cancel(account.id)}
                      disabled={busyId === account.id}
                      className="focus-ring rounded-full border border-border px-4 py-2 text-xs text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
                    >
                      لغو اشتراک
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'عملیات ناموفق بود.';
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
      <Link
        href="/auth"
        className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
      >
        ورود به حساب
      </Link>
    </div>
  );
}

function Forbidden() {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">دسترسی مدیر لازم است</h1>
      <p className="text-sm text-muted-foreground">این بخش فقط برای مدیران پلتفرم در دسترس است.</p>
      <Link
        href="/dashboard"
        className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
      >
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
