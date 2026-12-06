'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2, FlaskConical, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatToman } from '@/lib/utils';
import type { PaymentPurpose } from '@/lib/types';

const PURPOSE_LABELS: Record<PaymentPurpose, string> = {
  PLAN_UPGRADE: 'ارتقای اشتراک',
  PLAN_RENEW: 'تمدید اشتراک',
  BOOST: 'افزایش بازدید',
  VERIFICATION: 'احراز هویت',
  ASSET_INQUIRY: 'استعلام شماره/کارت',
  WALLET_TOPUP: 'شارژ کیف پول',
};

type PaymentView = {
  id: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED';
  purpose: PaymentPurpose;
  amountToman: number;
  failureReason: string | null;
};

export default function FakePaymentPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const [payment, setPayment] = useState<PaymentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api
      .paymentStatus(id)
      .then((data) => {
        if (!cancelled) setPayment(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(messageOf(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function confirm() {
    setBusy('confirm');
    setError(null);
    try {
      const result = await api.confirmFakePayment(id);
      window.location.assign(result.redirectUrl);
    } catch (confirmError) {
      setError(messageOf(confirmError));
      setBusy(null);
    }
  }

  async function cancel() {
    setBusy('cancel');
    setError(null);
    try {
      const result = await api.cancelFakePayment(id);
      window.location.assign(result.redirectUrl);
    } catch (cancelError) {
      setError(messageOf(cancelError));
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <Card>
        <CardHeader className="gap-2">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="size-5 text-brand" aria-hidden />
              درگاه پرداخت آزمایشی
            </CardTitle>
            <Badge variant="warning">حالت لوکال</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            این درگاه فقط برای تست محلی است؛ هیچ مبلغی از حساب شما کسر نمی‌شود و درخواستی به پی‌پینگ
            ارسال نمی‌گردد.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          {error ? (
            <Alert variant="destructive" role="alert" title="خطا">
              {error}
            </Alert>
          ) : null}

          {!payment && !error ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : null}

          {payment ? (
            <>
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">بابت</dt>
                  <dd className="font-semibold">{PURPOSE_LABELS[payment.purpose]}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">مبلغ قابل پرداخت</dt>
                  <dd className="text-lg font-bold">{formatToman(payment.amountToman)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">شناسه پرداخت</dt>
                  <dd className="font-mono text-xs text-muted-foreground" dir="ltr">
                    {payment.id}
                  </dd>
                </div>
              </dl>

              {payment.status === 'PENDING' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button variant="brand" size="lg" onClick={confirm} disabled={busy !== null}>
                    <CheckCircle2 aria-hidden />
                    {busy === 'confirm' ? 'در حال تأیید…' : 'پرداخت موفق'}
                  </Button>
                  <Button variant="outline" size="lg" onClick={cancel} disabled={busy !== null}>
                    <XCircle aria-hidden />
                    {busy === 'cancel' ? 'در حال لغو…' : 'انصراف از پرداخت'}
                  </Button>
                </div>
              ) : null}

              {payment.status === 'PAID' ? (
                <Alert variant="success" title="این پرداخت قبلاً تأیید شده است.">
                  <Link href="/dashboard" className={buttonClasses('outline', 'sm', 'mt-2')}>
                    بازگشت به داشبورد
                  </Link>
                </Alert>
              ) : null}

              {payment.status === 'FAILED' || payment.status === 'CANCELED' ? (
                <Alert variant="destructive" title="این پرداخت ناموفق یا لغو شده است.">
                  {payment.failureReason ?? 'برای ادامه یک پرداخت جدید شروع کنید.'}
                </Alert>
              ) : null}
            </>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'خطای نامشخصی رخ داد.';
}
