'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Loader2, ShieldCheck, Ticket, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { cn, faNumber } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { CurrencyToggle, Money } from '@/components/ui/currency-toggle';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Stepper } from '@/components/ui/stepper';
import { WheelDatePicker } from '@/components/ui/wheel-date-picker';
import { PaymentReceipt } from '@/components/payment-receipt';
import { PaymentMethods, type PaymentMethod } from '@/components/payment-methods';
import { toGregorian, toJalali } from '@/lib/jalali';
import { useSession } from '@/lib/use-session';
import type {
  InquiryField,
  VerificationRequest,
  VerificationStatus,
  VerificationStep,
} from '@/lib/types';

const STATUS_META: Record<
  VerificationStatus,
  { label: string; variant: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' }
> = {
  DRAFT: { label: 'در حال تکمیل اطلاعات', variant: 'secondary' },
  AWAITING_PAYMENT: { label: 'در انتظار پرداخت', variant: 'warning' },
  PAID: { label: 'پرداخت‌شده', variant: 'success' },
  PROCESSING: { label: 'در حال استعلام', variant: 'warning' },
  COMPLETED: { label: 'تکمیل‌شده', variant: 'success' },
  FAILED: { label: 'ناموفق', variant: 'destructive' },
};

const STEP_META: Record<string, { label: string; tone: string }> = {
  PENDING: { label: 'در انتظار', tone: 'text-muted-foreground' },
  PROCESSING: { label: 'در حال انجام', tone: 'text-warning' },
  COMPLETED: { label: 'موفق', tone: 'text-success' },
  FAILED: { label: 'ناموفق', tone: 'text-destructive' },
  SKIPPED: { label: 'ردشده', tone: 'text-muted-foreground' },
};

function emptyValues(
  fields: InquiryField[],
  input: Record<string, unknown> | null,
  phone: string | null,
) {
  const values: Record<string, string | boolean> = {};
  for (const field of fields) {
    const current = input?.[field.key];
    if (field.type === 'boolean') values[field.key] = current === true;
    else if (field.type === 'mobile' && phone) values[field.key] = phone;
    else values[field.key] = current === undefined || current === null ? '' : String(current);
  }
  return values;
}

function mergeFields(steps: VerificationStep[]): InquiryField[] {
  const merged: InquiryField[] = [];
  const index = new Map<string, InquiryField>();
  for (const step of steps) {
    for (const field of step.service.fields) {
      const existing = index.get(field.key);
      if (!existing) {
        const copy = { ...field };
        index.set(field.key, copy);
        merged.push(copy);
        continue;
      }
      if (field.required) existing.required = true;
    }
  }
  return merged;
}

function mergeInputs(steps: VerificationStep[]): Record<string, unknown> | null {
  const merged: Record<string, unknown> = {};
  let hasAny = false;
  for (const step of steps) {
    if (!step.input) continue;
    for (const [key, value] of Object.entries(step.input)) {
      if (value === null || value === undefined) continue;
      if (merged[key] === undefined) merged[key] = value;
      hasAny = true;
    }
  }
  return hasAny ? merged : null;
}

function parseDateValue(value: string): Date | null {
  const match = value.trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year > 1700) return new Date(year, month - 1, day);
  return toGregorian(year, month, day);
}

function formatDateValue(date: Date): string {
  const { jy, jm, jd } = toJalali(date);
  return `${jy}/${jm}/${jd}`;
}

function ticketHref(draft: { subject: string; message: string; category: string }): string {
  const params = new URLSearchParams({
    subject: draft.subject,
    message: draft.message,
    category: draft.category,
  });
  return `/support?${params.toString()}`;
}

export function VerificationFlow({
  initial,
  paymentSuccess = false,
  returnTo = null,
}: {
  initial: VerificationRequest;
  paymentSuccess?: boolean;
  returnTo?: string | null;
}) {
  const router = useRouter();
  const session = useSession();
  const [request, setRequest] = useState(initial);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [safeReturn, setSafeReturn] = useState<string | null>(null);
  const [wallet, setWallet] = useState<{ balanceToman: number; enabled: boolean } | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('wallet');

  const returnKey = `shomalicard:verification-return:${initial.id}`;

  useEffect(() => {
    const isSafe = (value: string | null): value is string =>
      Boolean(value && value.startsWith('/') && !value.startsWith('//'));
    if (isSafe(returnTo)) {
      try {
        window.sessionStorage.setItem(returnKey, returnTo);
      } catch {
        // ignore storage errors
      }
    }
    let candidate = returnTo;
    if (!candidate) {
      try {
        candidate = window.sessionStorage.getItem(returnKey);
      } catch {
        candidate = null;
      }
    }
    if (isSafe(candidate)) setSafeReturn(candidate);
  }, [returnTo, returnKey]);

  useEffect(() => {
    if (!safeReturn || request.status !== 'COMPLETED') return;
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.removeItem(returnKey);
      } catch {
        // ignore
      }
      router.replace(safeReturn);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [safeReturn, request.status, returnKey, router]);

  const accountPhone = session.status === 'ready' ? session.user.phone : null;

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;
    api
      .walletOverview()
      .then((data) => {
        if (!cancelled) {
          setWallet({ balanceToman: data.balanceToman, enabled: data.settings.enabled });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session.status]);

  const fields = useMemo(() => mergeFields(request.steps), [request.steps]);
  const completedSteps = request.steps.filter((step) => step.input !== null).length;

  useEffect(() => {
    setValues(emptyValues(fields, mergeInputs(request.steps), accountPhone));
  }, [fields, request.steps, accountPhone]);

  const refresh = useCallback(async () => {
    const updated = await api.getVerification(request.id);
    setRequest(updated);
    return updated;
  }, [request.id]);

  useEffect(() => {
    if (request.status !== 'PAID' && request.status !== 'PROCESSING') return;
    const timer = window.setInterval(() => {
      refresh().catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [request.status, refresh]);

  async function submitStep() {
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.submitVerificationInput(request.id, values);
      setRequest(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ثبت اطلاعات ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  }

  async function checkout() {
    setCheckingOut(true);
    setError(null);
    try {
      const result = await api.checkoutVerification(request.id, method === 'wallet');
      if ('applied' in result && result.applied) {
        await refresh();
      } else if ('gatewayUrl' in result) {
        window.location.href = result.gatewayUrl;
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VERIFICATION_RESUME_REQUIRED') {
        const target = (err.details as { requestId?: string } | undefined)?.requestId;
        if (target) {
          router.push(`/dashboard/verifications/${target}`);
          return;
        }
      }
      setError(err instanceof ApiError ? err.message : 'ایجاد پرداخت ناموفق بود.');
    } finally {
      setCheckingOut(false);
    }
  }

  async function retry() {
    setRetrying(true);
    setError(null);
    try {
      const result = await api.retryVerification(request.id, method === 'wallet');
      if ('applied' in result && result.applied) {
        await refresh();
      } else if ('gatewayUrl' in result) {
        window.location.href = result.gatewayUrl;
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تلاش مجدد ناموفق بود.');
    } finally {
      setRetrying(false);
    }
  }

  const status = STATUS_META[request.status];
  const total = request.steps.reduce((sum, step) => sum + step.priceToman, 0);

  return (
    <div className="space-y-5">
      {paymentSuccess ? (
        <PaymentReceipt
          amountToman={request.totalToman || total}
          reference={request.id}
          note="استعلام‌ها مرحله‌به‌مرحله انجام و نتیجه در پروفایل شما ثبت می‌شود."
        />
      ) : null}

      <Card className="space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-brand" aria-hidden />
            <h1 className="text-lg font-bold">احراز هویت — {request.typeLabel}</h1>
          </div>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>

        <Stepper
          current={Math.min(completedSteps, request.steps.length - 1)}
          steps={request.steps.map((step) => ({
            label: step.service.title,
            description:
              step.status === 'COMPLETED'
                ? 'تکمیل شد'
                : step.status === 'FAILED'
                  ? 'ناموفق'
                  : undefined,
          }))}
        />
      </Card>

      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}

      {request.status === 'DRAFT' && request.steps.length > 0 ? (
        <Card className="space-y-4 p-5">
          <div>
            <h2 className="font-bold">اطلاعات مورد نیاز استعلام‌ها</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              همه اطلاعات لازم برای {faNumber(request.steps.length)} استعلام را یک‌بار وارد کنید؛
              مقادیر تکراری فقط یک بار پرسیده می‌شوند.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <FieldInput
                key={field.key}
                field={field}
                value={values[field.key]}
                locked={field.type === 'mobile' && Boolean(accountPhone)}
                onChange={(value) => setValues((prev) => ({ ...prev, [field.key]: value }))}
              />
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={submitStep} disabled={submitting}>
              {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              ثبت اطلاعات و ادامه
            </Button>
          </div>
        </Card>
      ) : null}

      {request.status === 'AWAITING_PAYMENT' ? (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">پیش‌فاکتور استعلام‌ها</h2>
            <CurrencyToggle size="sm" />
          </div>
          <DataTable
            rows={request.steps.map((step) => ({
              id: step.id,
              title: step.service.title,
              provider: step.service.provider === 'API_IR' ? 'API.ir' : 'زحل',
              price: step.priceToman,
            }))}
            rowKey={(row) => row.id}
            pageSize={20}
            columns={[
              { key: 'title', header: 'استعلام' },
              { key: 'provider', header: 'سرویس' },
              {
                key: 'price',
                header: 'هزینه',
                numeric: true,
                cell: (row) => <Money amount={row.price} />,
              },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="text-sm text-muted-foreground">مبلغ قابل پرداخت</span>
            <span className="text-lg font-extrabold">
              <Money amount={total} />
            </span>
          </div>
          <PaymentMethods
            amountToman={total}
            walletBalance={wallet?.balanceToman ?? 0}
            walletEnabled={wallet?.enabled ?? false}
            value={method}
            onChange={setMethod}
          />
          <Button onClick={checkout} disabled={checkingOut} className="w-full">
            {checkingOut ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            پرداخت و انجام استعلام‌ها
          </Button>
        </Card>
      ) : null}

      {request.status === 'PAID' || request.status === 'PROCESSING' ? (
        <Card className="flex items-center gap-3 p-5 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-brand" aria-hidden />
          استعلام‌ها در حال انجام هستند؛ این صفحه به‌صورت خودکار به‌روزرسانی می‌شود.
        </Card>
      ) : null}

      {request.status === 'COMPLETED' || request.status === 'FAILED' ? (
        <Card className="space-y-4 p-5">
          <h2 className="font-bold">نتیجه استعلام‌ها</h2>
          {safeReturn && request.status === 'COMPLETED' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-success/30 bg-success/5 p-3 text-sm">
              <span>احراز هویت با موفقیت انجام شد؛ اطلاعات کسب‌وکار شما حفظ شده است.</span>
              <Link href={safeReturn} className={buttonClasses('default', 'sm')}>
                بازگشت و ادامهٔ ثبت کسب‌وکار
              </Link>
            </div>
          ) : null}
          {request.status === 'FAILED' ? (
            <div className="space-y-2 rounded-control border border-warning/30 bg-warning/5 p-3 text-sm">
              {request.retry ? (
                <>
                  <p>
                    {request.retry.kind === 'FREE'
                      ? 'استعلام به دلیل خطای سرویس انجام نشد؛ تلاش مجدد بدون هزینه است.'
                      : 'اطلاعات وارد شده با سوابق مطابقت نداشت؛ برای تلاش مجدد باید هزینه استعلام پرداخت شود.'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    تلاش مجدد باقی‌مانده: {faNumber(request.retriesRemaining)} از{' '}
                    {faNumber(request.maxRetries)}
                  </p>
                  {request.retry.kind !== 'FREE' ? (
                    <PaymentMethods
                      amountToman={request.retry.amountToman}
                      walletBalance={wallet?.balanceToman ?? 0}
                      walletEnabled={wallet?.enabled ?? false}
                      value={method}
                      onChange={setMethod}
                    />
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={retry} disabled={retrying}>
                      {retrying ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                      {request.retry.kind === 'FREE'
                        ? 'استعلام مجدد (بدون هزینه)'
                        : `پرداخت مجدد و استعلام (${request.retry.amountToman.toLocaleString('fa-IR')} تومان)`}
                    </Button>
                    {request.ticketDraft ? (
                      <Link
                        href={ticketHref(request.ticketDraft)}
                        className={buttonClasses('outline', 'md')}
                      >
                        <Ticket className="size-4" aria-hidden />
                        ثبت تیکت پشتیبانی
                      </Link>
                    ) : null}
                  </div>
                </>
              ) : request.retryLimitReached && request.ticketDraft ? (
                <>
                  <p>
                    سقف تلاش مجدد ({faNumber(request.maxRetries)} بار) تکمیل شده است. برای پیگیری
                    بیشتر یک تیکت با متن آماده ثبت کنید.
                  </p>
                  <Link
                    href={ticketHref(request.ticketDraft)}
                    className={buttonClasses('default', 'md')}
                  >
                    <Ticket className="size-4" aria-hidden />
                    ثبت تیکت با متن آماده
                  </Link>
                </>
              ) : null}
            </div>
          ) : null}
          <ol className="space-y-3">
            {request.steps.map((step) => {
              const meta = STEP_META[step.status] ?? STEP_META.PENDING;
              return (
                <li key={step.id} className="rounded-control border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{step.service.title}</span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-xs font-semibold',
                        meta.tone,
                      )}
                    >
                      {step.status === 'COMPLETED' ? (
                        <CheckCircle2 className="size-4" aria-hidden />
                      ) : step.status === 'FAILED' ? (
                        <XCircle className="size-4" aria-hidden />
                      ) : (
                        <Clock className="size-4" aria-hidden />
                      )}
                      {meta.label}
                    </span>
                  </div>
                  {step.error ? (
                    <p className="mt-2 text-xs text-destructive">
                      {step.failureKind === 'TECHNICAL'
                        ? 'خطای سرویس: '
                        : step.failureKind === 'REJECTED'
                          ? 'داده نامعتبر: '
                          : ''}
                      {step.error}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
            <span className="text-muted-foreground">شناسه درخواست</span>
            <span className="inline-flex items-center gap-2">
              <bdi dir="ltr" className="text-xs">
                {request.id}
              </bdi>
              <CopyButton value={request.id} size="sm" />
            </span>
          </div>
        </Card>
      ) : null}

      <p className="text-center text-xs text-muted-foreground">
        تعداد مراحل: {faNumber(request.steps.length)} — مبلغ کل: <Money amount={total} />
      </p>
    </div>
  );
}

function FieldInput({
  field,
  value,
  locked = false,
  onChange,
}: {
  field: InquiryField;
  value: string | boolean | undefined;
  locked?: boolean;
  onChange: (value: string | boolean) => void;
}) {
  if (field.type === 'boolean') {
    return (
      <label className="flex min-h-11 items-center gap-2 rounded-control border border-border px-3 text-sm">
        <input
          type="checkbox"
          checked={value === true}
          disabled={locked}
          onChange={(event) => onChange(event.target.checked)}
          className="size-4 accent-[var(--brand)]"
        />
        {field.label}
      </label>
    );
  }

  if (field.type === 'select') {
    const options = field.options ?? [];
    const current = typeof value === 'string' ? value : '';

    if (options.length > 0 && options.length <= 3) {
      return (
        <fieldset className="space-y-1.5 text-sm">
          <legend className="font-medium">
            {field.label}
            {field.required ? <span className="text-destructive"> *</span> : null}
          </legend>
          <div role="radiogroup" aria-label={field.label} className="grid grid-cols-2 gap-2">
            {options.map((option) => {
              const selected = current === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center justify-center rounded-control border px-3 text-sm font-medium transition-colors',
                    selected
                      ? 'border-brand bg-brand/5 text-brand'
                      : 'border-border text-foreground hover:bg-secondary',
                    locked && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <input
                    type="radio"
                    name={field.key}
                    value={option.value}
                    checked={selected}
                    disabled={locked}
                    onChange={() => onChange(option.value)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              );
            })}
          </div>
        </fieldset>
      );
    }

    return (
      <label className="space-y-1.5 text-sm">
        <span className="font-medium">
          {field.label}
          {field.required ? <span className="text-destructive"> *</span> : null}
        </span>
        <select
          value={current}
          disabled={locked}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full rounded-field border border-input bg-field px-3 text-sm shadow-field focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <option value="">انتخاب کنید</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === 'date') {
    const current = typeof value === 'string' ? value : '';
    return (
      <div className="space-y-1.5 text-sm sm:col-span-2">
        <span className="font-medium">
          {field.label}
          {field.required ? <span className="text-destructive"> *</span> : null}
        </span>
        <WheelDatePicker
          value={parseDateValue(current)}
          onChange={(date) => onChange(formatDateValue(date))}
          minYear={1300}
          maxYear={toJalali(new Date()).jy}
        />
      </div>
    );
  }

  const ltr = ['number', 'nationalId', 'mobile', 'phone', 'date', 'iban', 'card', 'email'].includes(
    field.type,
  );
  return (
    <label className="space-y-1.5 text-sm">
      <span className="font-medium">
        {field.label}
        {field.required ? <span className="text-destructive"> *</span> : null}
      </span>
      <Input
        dir={ltr ? 'ltr' : undefined}
        value={typeof value === 'string' ? value : ''}
        readOnly={locked}
        disabled={locked}
        aria-readonly={locked || undefined}
        className={locked ? 'cursor-not-allowed bg-muted text-muted-foreground' : undefined}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder}
        inputMode={field.type === 'number' ? 'numeric' : undefined}
      />
      {locked ? (
        <span className="text-xs text-muted-foreground">این شماره از حساب شما خوانده شده است.</span>
      ) : null}
    </label>
  );
}
