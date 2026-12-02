'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { BusinessForm } from '@/components/business-form';
import { useSession } from '@/lib/use-session';
import type { BusinessInput, DirectoryFilters } from '@/lib/types';
import { ArrowRight } from 'lucide-react';

export default function NewBusinessPage() {
  const router = useRouter();
  const session = useSession();
  const [filters, setFilters] = useState<DirectoryFilters | null>(null);
  const [allowedLinkTypes, setAllowedLinkTypes] = useState<string[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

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

    return () => {
      cancelled = true;
    };
  }, [session.status]);

  async function create(input: BusinessInput) {
    const created = await api.createBusiness(input);
    router.push(`/dashboard/businesses/${created.id}`);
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
          <h1 className="mt-2 text-2xl font-extrabold">کسب‌وکار جدید</h1>
          <p className="text-sm text-muted-foreground">
            اطلاعات اصلی و سه سطح عمومی کارت، بیولینک و صفحه اختصاصی را تکمیل کنید.
          </p>
        </div>
      </header>

      {loadError ? (
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
          {loadError}
        </div>
      ) : null}

      <BusinessForm
        filters={filters}
        submitLabel="ساخت کسب‌وکار"
        allowedLinkTypes={allowedLinkTypes}
        onSubmit={create}
      />
    </div>
  );
}
