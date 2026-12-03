'use client';

import Link from 'next/link';
import { ArrowRight, Printer } from 'lucide-react';
import type { InvoiceDetail } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CurrencyToggle, Money } from '@/components/ui/currency-toggle';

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
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> {backLabel}
        </Link>
        <div className="flex items-center gap-2">
          <CurrencyToggle size="sm" />
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            چاپ فاکتور
          </Button>
        </div>
      </div>

      <Card className="invoice-sheet space-y-6 p-6 sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div className="space-y-1">
            <p className="text-lg font-extrabold">شمالی‌کارد</p>
            <p className="text-sm text-muted-foreground">معرفی و تبلیغ کسب‌وکارها</p>
            <p className="text-xs text-muted-foreground" dir="ltr">
              shomalicard.ir
            </p>
          </div>
          <div className="space-y-2 text-end">
            <h1 className="text-xl font-bold">فاکتور فروش</h1>
            <p className="text-sm text-muted-foreground">
              شماره: <span dir="ltr">{invoice.number}</span>
            </p>
            <p className="text-sm text-muted-foreground">تاریخ صدور: {issuedAt}</p>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1 rounded-control bg-secondary/40 p-4">
            <h2 className="text-sm font-bold">خریدار</h2>
            <p className="text-sm">{invoice.buyerName}</p>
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
          <div className="space-y-1 rounded-control bg-secondary/40 p-4">
            <h2 className="text-sm font-bold">جزئیات پرداخت</h2>
            <p className="text-sm">{invoice.purposeLabel}</p>
            {paidAt ? (
              <p className="text-xs text-muted-foreground">تاریخ پرداخت: {paidAt}</p>
            ) : null}
            {invoice.payment?.paymentCode ? (
              <p className="text-xs text-muted-foreground">
                کد پیگیری: <span dir="ltr">{invoice.payment.paymentCode}</span>
              </p>
            ) : null}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold">{invoice.title}</h2>
          {invoice.description ? (
            <p className="text-xs text-muted-foreground">{invoice.description}</p>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-start text-xs text-muted-foreground">
                  <th className="py-2 text-start font-medium">شرح</th>
                  <th className="py-2 text-start font-medium">تعداد</th>
                  <th className="py-2 text-start font-medium">مبلغ واحد</th>
                  <th className="py-2 text-start font-medium">جمع</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item) => (
                  <tr key={item.id} className="border-b border-border/60">
                    <td className="py-3">
                      <p>{item.title}</p>
                      {item.description ? (
                        <p className="text-xs text-muted-foreground">{item.description}</p>
                      ) : null}
                    </td>
                    <td className="py-3">{faNumber(item.quantity)}</td>
                    <td className="py-3">
                      <Money amount={item.unitPriceToman} />
                    </td>
                    <td className="py-3">
                      <Money amount={item.totalToman} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col items-end gap-1 border-t border-border pt-4 text-sm">
          <p className="text-muted-foreground">
            جمع کل:{' '}
            <span className="text-foreground">
              <Money amount={invoice.subtotalToman} />
            </span>
          </p>
          {invoice.discountToman > 0 ? (
            <p className="text-muted-foreground">
              تخفیف:{' '}
              <span className="text-foreground">
                <Money amount={invoice.discountToman} />
              </span>
            </p>
          ) : null}
          {invoice.taxToman > 0 ? (
            <p className="text-muted-foreground">
              مالیات:{' '}
              <span className="text-foreground">
                <Money amount={invoice.taxToman} />
              </span>
            </p>
          ) : null}
          <p className="text-base font-bold">
            مبلغ قابل پرداخت:{' '}
            <span className="text-brand">
              <Money amount={invoice.totalToman} />
            </span>
          </p>
        </section>

        {invoice.status === 'VOID' ? (
          <p className="rounded-control bg-destructive/10 p-3 text-xs text-destructive">
            این فاکتور باطل شده است.
          </p>
        ) : null}

        <footer className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          این فاکتور به‌صورت الکترونیکی صادر شده است.
          <Link href="/support" className={`${buttonClasses('ghost', 'sm')} no-print ms-2`}>
            پشتیبانی
          </Link>
        </footer>
      </Card>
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
