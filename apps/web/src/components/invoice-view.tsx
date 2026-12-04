'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, Printer, ReceiptText } from 'lucide-react';
import type { InvoiceDetail } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CurrencyToggle, Money } from '@/components/ui/currency-toggle';

const SELLER_NAME = 'شمالی‌کارد';
const SELLER_TAGLINE = 'پلتفرم معرفی و تبلیغ کسب‌وکارها';
const SELLER_SITE = 'shomalicard.ir';
const SELLER_EMAIL = 'support@shomalicard.ir';

export function InvoiceView({
  invoice,
  backHref,
  backLabel,
  showBuyerContact = false,
}: {
  invoice: InvoiceDetail;
  backHref: string;
  backLabel: string;
  showBuyerContact?: boolean;
}) {
  const issuedAt = new Date(invoice.issuedAt).toLocaleDateString('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const paidAt = invoice.paidAt
    ? new Date(invoice.paidAt).toLocaleDateString('fa-IR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  return (
    <div className="space-y-4">
      <div className="no-print mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> {backLabel}
        </Link>
        <div className="flex items-center gap-2">
          <CurrencyToggle size="sm" />
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            چاپ / دانلود PDF
          </Button>
        </div>
      </div>

      <Card className="invoice-sheet light mx-auto w-full max-w-3xl overflow-hidden p-0">
        <div className="h-1.5 w-full bg-brand" aria-hidden />

        <div className="space-y-7 p-6 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-border pb-6">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-control bg-brand text-brand-foreground">
                <ReceiptText className="size-6" aria-hidden />
              </span>
              <div className="space-y-0.5">
                <p className="text-lg font-extrabold">{SELLER_NAME}</p>
                <p className="text-xs text-muted-foreground">{SELLER_TAGLINE}</p>
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {SELLER_SITE}
                </p>
              </div>
            </div>
            <div className="space-y-1.5 text-end">
              <h1 className="text-2xl font-black tracking-tight">فاکتور فروش</h1>
              <p className="text-xs text-muted-foreground">صورت‌حساب الکترونیکی</p>
              <InvoiceStatusBadge status={invoice.status} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1 rounded-control border border-border p-4">
              <h2 className="mb-1 text-xs font-bold text-muted-foreground">فروشنده</h2>
              <p className="text-sm font-semibold">{SELLER_NAME}</p>
              <p className="text-xs text-muted-foreground">{SELLER_TAGLINE}</p>
              <p className="text-xs text-muted-foreground" dir="ltr">
                {SELLER_SITE}
              </p>
            </div>
            <div className="space-y-1 rounded-control border border-border p-4">
              <h2 className="mb-1 text-xs font-bold text-muted-foreground">خریدار</h2>
              <p className="text-sm font-semibold">{invoice.buyerName}</p>
              {showBuyerContact && invoice.buyerPhone ? (
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {invoice.buyerPhone}
                </p>
              ) : null}
              {showBuyerContact && invoice.buyerEmail ? (
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {invoice.buyerEmail}
                </p>
              ) : null}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 rounded-control bg-secondary/50 p-4 text-sm sm:grid-cols-4">
            <Meta label="شماره فاکتور" value={<span dir="ltr">{invoice.number}</span>} />
            <Meta label="تاریخ صدور" value={issuedAt} />
            <Meta label="تاریخ پرداخت" value={paidAt ?? '—'} />
            <Meta
              label="کد پیگیری"
              value={
                invoice.payment?.paymentCode ? (
                  <span dir="ltr">{invoice.payment.paymentCode}</span>
                ) : (
                  '—'
                )
              }
            />
          </dl>

          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold">{invoice.title}</h2>
              <span className="text-xs text-muted-foreground">{invoice.purposeLabel}</span>
            </div>
            {invoice.description ? (
              <p className="text-xs text-muted-foreground">{invoice.description}</p>
            ) : null}

            <div className="overflow-x-auto">
              <table className="w-full border-collapse overflow-hidden rounded-control text-sm">
                <thead>
                  <tr className="bg-secondary text-xs">
                    <th className="border border-border px-3 py-2 text-start font-semibold">#</th>
                    <th className="border border-border px-3 py-2 text-start font-semibold">شرح</th>
                    <th className="border border-border px-3 py-2 text-center font-semibold">
                      تعداد
                    </th>
                    <th className="border border-border px-3 py-2 text-start font-semibold">
                      مبلغ واحد
                    </th>
                    <th className="border border-border px-3 py-2 text-start font-semibold">
                      مبلغ کل
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item, index) => (
                    <tr key={item.id} className="align-top">
                      <td className="border border-border px-3 py-3 text-muted-foreground">
                        {faNumber(index + 1)}
                      </td>
                      <td className="border border-border px-3 py-3">
                        <p className="font-medium">{item.title}</p>
                        {item.description ? (
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                        ) : null}
                      </td>
                      <td className="border border-border px-3 py-3 text-center">
                        {faNumber(item.quantity)}
                      </td>
                      <td className="border border-border px-3 py-3">
                        <Money amount={item.unitPriceToman} />
                      </td>
                      <td className="border border-border px-3 py-3 font-medium">
                        <Money amount={item.totalToman} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 rounded-control border border-border p-4 text-sm">
              <div className="flex items-center justify-between gap-4 text-muted-foreground">
                <span>جمع کل</span>
                <span className="text-foreground">
                  <Money amount={invoice.subtotalToman} />
                </span>
              </div>
              {invoice.discountToman > 0 ? (
                <div className="flex items-center justify-between gap-4 text-muted-foreground">
                  <span>تخفیف</span>
                  <span className="text-success">
                    <Money amount={invoice.discountToman} />
                  </span>
                </div>
              ) : null}
              {invoice.taxToman > 0 ? (
                <div className="flex items-center justify-between gap-4 text-muted-foreground">
                  <span>مالیات</span>
                  <span className="text-foreground">
                    <Money amount={invoice.taxToman} />
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-4 border-t border-border pt-2 text-base font-extrabold">
                <span>مبلغ قابل پرداخت</span>
                <span className="text-brand">
                  <Money amount={invoice.totalToman} />
                </span>
              </div>
            </div>
          </div>

          {invoice.status === 'VOID' ? (
            <p className="rounded-control bg-destructive/10 p-3 text-xs font-semibold text-destructive">
              این فاکتور باطل شده است و قابل استناد نیست.
            </p>
          ) : null}

          <div className="grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
            <div className="space-y-1 text-xs leading-6 text-muted-foreground">
              <p className="font-semibold text-foreground">توضیحات</p>
              <p>
                این فاکتور به‌صورت الکترونیکی صادر شده است و با استعلام شماره فاکتور در سامانه قابل
                راستی‌آزمایی است.
              </p>
            </div>
            <div className="flex flex-col items-center justify-end gap-2 text-center">
              <div className="h-16 w-40 border-b border-dashed border-border" aria-hidden />
              <p className="text-xs text-muted-foreground">مهر و امضای فروشنده</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <span>
              {SELLER_NAME} — <span dir="ltr">{SELLER_SITE}</span>
            </span>
            <span>
              پشتیبانی: <span dir="ltr">{SELLER_EMAIL}</span>
            </span>
            <Link href="/support" className={`${buttonClasses('ghost', 'sm')} no-print`}>
              پشتیبانی
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function InvoiceStatusBadge({ status }: { status: InvoiceDetail['status'] }) {
  if (status === 'VOID') {
    return (
      <Badge variant="destructive" className="rounded-full bg-destructive/10 px-2 py-0.5">
        باطل‌شده
      </Badge>
    );
  }
  return (
    <Badge variant="success" className="rounded-full bg-success/10 px-2 py-0.5">
      پرداخت‌شده
    </Badge>
  );
}
