'use client';

import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { faNumber } from '@/lib/utils';
import type { AnalyticsOverview } from '@/lib/types';

export function AnalyticsPanel() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .myAnalytics()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(errorOf(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Card className="space-y-4 p-6">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <BarChart3 className="size-5 text-brand" aria-hidden />
          آمار بازدید
        </h2>
        <p className="text-sm text-muted-foreground">
          نمایش، کلیک روی راه‌های تماس، لایک و ذخیره کسب‌وکارهای شما
        </p>
      </div>

      {error ? (
        <Alert variant="destructive" title="دریافت آمار ناموفق بود">
          {error}
        </Alert>
      ) : null}

      {!data && !error ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-16 rounded-control" />
          ))}
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="کل نمایش" value={data.totals.total} />
            <Stat label="کلیک روی راه‌های تماس" value={data.totals.CONTACT_CLICK} />
            <Stat label="لایک" value={data.totals.likes} />
            <Stat label="ذخیره" value={data.totals.saves} />
          </div>

          {data.businesses.length === 0 ? (
            <p className="rounded-control bg-secondary px-4 py-6 text-center text-sm text-muted-foreground">
              هنوز کسب‌وکاری برای نمایش آمار ندارید.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="py-2 text-start font-normal">کسب‌وکار</th>
                    <th className="py-2 text-start font-normal">نمایش</th>
                    <th className="py-2 text-start font-normal">کلیک</th>
                    <th className="py-2 text-start font-normal">لایک</th>
                    <th className="py-2 text-start font-normal">ذخیره</th>
                    <th className="py-2 text-start font-normal">۳۰ روز اخیر</th>
                  </tr>
                </thead>
                <tbody>
                  {data.businesses.map((business) => (
                    <tr key={business.id} className="border-b border-border/60">
                      <td className="py-2 font-semibold">{business.name}</td>
                      <td className="py-2">{faNumber(business.totals.total)}</td>
                      <td className="py-2">{faNumber(business.totals.CONTACT_CLICK)}</td>
                      <td className="py-2">{faNumber(business.totals.likes)}</td>
                      <td className="py-2">{faNumber(business.totals.saves)}</td>
                      <td className="py-2">{faNumber(business.last30Days.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-control bg-secondary px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold">{faNumber(value)}</p>
    </div>
  );
}

function errorOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'دریافت آمار ناموفق بود.';
}
