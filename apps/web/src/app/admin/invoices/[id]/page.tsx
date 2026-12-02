'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { InvoiceDetail } from '@/lib/types';
import { InvoiceView } from '@/components/invoice-view';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function AdminInvoicePage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const session = useSession();
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN' || !id) return;
    let cancelled = false;
    api
      .adminInvoice(id)
      .then((detail) => {
        if (!cancelled) setInvoice(detail);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(loadError instanceof ApiError ? loadError.message : 'دریافت فاکتور ناموفق بود.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [session, id]);

  if (session.status === 'error') {
    return (
      <Card className="mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">دسترسی به فاکتور ممکن نیست</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link href="/auth" className={buttonClasses('default', 'md')}>
          ورود به حساب
        </Link>
      </Card>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive" title="خطا در دریافت فاکتور">
          {error}
        </Alert>
        <Link href="/admin/invoices" className={buttonClasses('outline', 'md')}>
          بازگشت به فاکتورها
        </Link>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 rounded-surface" />
        <Skeleton className="h-96 rounded-surface" />
      </div>
    );
  }

  return (
    <InvoiceView
      invoice={invoice}
      backHref="/admin/invoices"
      backLabel="بازگشت به فهرست فاکتورها"
      showBuyerContact
    />
  );
}
