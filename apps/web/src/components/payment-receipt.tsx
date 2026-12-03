'use client';

import { CheckCircle2 } from 'lucide-react';
import { CopyButton } from '@/components/ui/copy-button';
import { Money } from '@/components/ui/currency-toggle';
import { cn } from '@/lib/utils';

export function PaymentReceipt({
  amountToman,
  reference,
  title = 'پرداخت با موفقیت انجام شد',
  note,
  className,
}: {
  amountToman: number;
  reference: string;
  title?: string;
  note?: string;
  className?: string;
}) {
  const date = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(new Date());

  return (
    <div className={cn('mx-auto w-full max-w-sm', className)}>
      <div className="rounded-t-3xl border border-b-0 border-border bg-card px-6 pb-6 pt-8 text-center">
        <CheckCircle2 className="mx-auto size-16 text-success" aria-hidden />
        <h2 className="mt-4 text-lg font-bold">{title}</h2>
        {note ? <p className="mt-1 text-sm text-muted-foreground">{note}</p> : null}
        <div className="mt-5 text-2xl font-extrabold tabular-nums">
          <Money amount={amountToman} />
        </div>
      </div>
      <div className="relative border-x border-border bg-card px-6">
        <div className="absolute inset-x-0 -top-px border-t border-dashed border-border" />
        <dl className="space-y-2 py-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">شماره پیگیری</dt>
            <dd className="inline-flex items-center gap-1.5">
              <bdi dir="ltr" className="font-mono text-xs">
                {reference}
              </bdi>
              <CopyButton value={reference} size="sm" />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">تاریخ و ساعت</dt>
            <dd className="tabular-nums">{date}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">درگاه</dt>
            <dd>پی‌پینگ</dd>
          </div>
        </dl>
      </div>
      <div className="flex items-center justify-center rounded-b-3xl border border-t-0 border-border bg-secondary/40 px-6 py-3 text-xs text-muted-foreground">
        رسید پرداخت — شمالی‌کارد
      </div>
    </div>
  );
}
