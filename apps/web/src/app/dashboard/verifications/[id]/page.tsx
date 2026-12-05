'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { VerificationFlow } from '@/components/verification-flow';
import type { VerificationRequest } from '@/lib/types';

export default function VerificationDetailPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const session = useSession();
  const [request, setRequest] = useState<VerificationRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;
    api
      .getVerification(params.id)
      .then((data) => {
        if (!cancelled) setRequest(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'دریافت درخواست ناموفق بود.');
      });
    return () => {
      cancelled = true;
    };
  }, [params.id, session.status]);

  return (
    <div className="space-y-4">
      <Link
        href="/dashboard/verifications"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowRight className="size-4" aria-hidden />
        بازگشت به احراز هویت
      </Link>
      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}
      {!request && !error ? <Skeleton className="h-64" /> : null}
      {request ? (
        <VerificationFlow
          initial={request}
          paymentSuccess={searchParams.get('payment') === 'success'}
          returnTo={searchParams.get('returnTo')}
        />
      ) : null}
    </div>
  );
}
