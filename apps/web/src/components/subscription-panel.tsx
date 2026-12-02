'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, CreditCard, Sparkles } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { priceForInterval, priceTableOf, type PricingDraft } from '@/lib/pricing';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { faNumber, faPercent, formatToman } from '@/lib/utils';
import type { BillingOverview, BillingPlan, PlanInterval } from '@/lib/types';

const PERIODS: { interval: PlanInterval; label: string }[] = [
  { interval: 'MONTHLY', label: 'ماهانه' },
  { interval: 'QUARTERLY', label: 'سه‌ماهه' },
  { interval: 'SEMIANNUAL', label: 'شش‌ماهه' },
  { interval: 'YEARLY', label: 'یک‌ساله' },
];

interface PricingSource {
  monthlyPriceToman: number;
  quarterlyDiscount: number;
  semiAnnualDiscount: number;
  yearlyDiscount: number;
  payPerUseMarkup: number;
}

export function SubscriptionPanel({ onChanged }: { onChanged?: () => void }) {
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (payment === 'success') {
      setNotice('پرداخت با موفقیت انجام شد و طرح شما به‌روزرسانی شد.');
    } else if (payment === 'failed') {
      setError(params.get('message') ?? 'پرداخت ناموفق بود یا لغو شد.');
    }
    api
      .billingOverview()
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(messageOf(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function upgrade(planId: string, interval: PlanInterval) {
    setBusyKey(`upgrade:${planId}`);
    setError(null);
    setNotice(null);
    try {
      const result = await api.upgradePlan(planId, interval);
      if (!result.applied) {
        window.location.assign(result.gatewayUrl);
        return;
      }
      const next = await api.billingOverview();
      setOverview(next);
      setNotice('طرح شما ارتقا یافت.');
      onChanged?.();
    } catch (upgradeError) {
      setError(messageOf(upgradeError));
    } finally {
      setBusyKey(null);
    }
  }

  async function renew(interval: PlanInterval) {
    setBusyKey('renew');
    setError(null);
    setNotice(null);
    try {
      const result = await api.renewPlan(interval);
      if (!result.applied) {
        window.location.assign(result.gatewayUrl);
        return;
      }
      const next = await api.billingOverview();
      setOverview(next);
      setNotice('اشتراک شما تمدید شد.');
      onChanged?.();
    } catch (renewError) {
      setError(messageOf(renewError));
    } finally {
      setBusyKey(null);
    }
  }

  const upgradablePlans = overview?.plans.filter((plan) => plan.upgradable) ?? [];

  return (
    <Card className="space-y-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <CreditCard className="size-5 text-brand" aria-hidden />
            طرح و اشتراک
          </h2>
          <p className="text-sm text-muted-foreground">طرح فعلی، محدودیت‌ها، ارتقا و تمدید</p>
        </div>
        {overview?.plan ? (
          <Badge variant="brand" className="rounded-full bg-brand/10 px-3 py-1">
            طرح فعلی: {overview.plan.name}
          </Badge>
        ) : null}
      </div>

      {notice ? <Alert variant="success" title={notice} /> : null}
      {error ? (
        <Alert variant="destructive" title="عملیات ناموفق بود">
          {error}
        </Alert>
      ) : null}

      {overview === null ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-16 rounded-control" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="کسب‌وکارهای شما"
              value={`${faNumber(overview.usage.businesses)} از ${formatLimit(overview.usage.maxBusinesses)}`}
            />
            <Stat label="کارت ویزیت" value={formatLimit(overview.limits.BUSINESS_CARD)} />
            <Stat label="بیولینک" value={formatLimit(overview.limits.BIOLINK)} />
            <Stat
              label="نمایش راه‌های تماس"
              value={overview.features.CONTACT_INFO === false ? 'غیرفعال' : 'فعال'}
            />
          </div>

          {overview.subscription ? (
            <RenewSection
              subscription={overview.subscription}
              busy={busyKey === 'renew'}
              onRenew={renew}
            />
          ) : null}

          {!overview.canUpgrade ? (
            <Alert variant="info" title="ساخت کسب‌وکار لازم است">
              برای انتخاب یا ارتقای طرح ابتدا یک کسب‌وکار بسازید؛ طرح انتخابی روی همه کسب‌وکارهای
              شما اعمال می‌شود.
            </Alert>
          ) : null}

          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="size-4 text-brand" aria-hidden />
              ارتقای طرح
            </h3>
            {upgradablePlans.length === 0 ? (
              <Alert variant="info" title="بالاترین طرح فعال است">
                شما در بالاترین طرح موجود هستید.
              </Alert>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {upgradablePlans.map((plan) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    busy={busyKey === `upgrade:${plan.id}`}
                    disabled={!overview.canUpgrade || busyKey !== null}
                    onSelect={(interval) => upgrade(plan.id, interval)}
                  />
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              با انتخاب یک طرح، اشتراک همه کسب‌وکارهای شما به‌روزرسانی می‌شود. تنزل طرح امکان‌پذیر
              نیست.
            </p>
          </div>
        </>
      )}
    </Card>
  );
}

function PlanCard({
  plan,
  busy,
  disabled,
  onSelect,
}: {
  plan: BillingPlan;
  busy: boolean;
  disabled: boolean;
  onSelect: (interval: PlanInterval) => void;
}) {
  const [selected, setSelected] = useState<PlanInterval>(initialInterval(plan.interval));
  const contactEnabled =
    plan.features.find((feature) => feature.feature === 'CONTACT_INFO')?.enabled ?? true;

  return (
    <div className="flex flex-col gap-3 rounded-surface border-line border-border p-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-bold">{plan.name}</h4>
          <Badge className="rounded-full bg-secondary px-2 py-1">
            تا {formatLimit(plan.businessLimit)} کسب‌وکار
          </Badge>
        </div>
        {plan.description ? (
          <p className="text-xs leading-6 text-muted-foreground">{plan.description}</p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          راه‌های تماس: {contactEnabled ? 'نمایش کامل' : 'نمایش محدود'}
        </p>
      </div>

      <PeriodSelector
        pricing={plan}
        name={`upgrade-${plan.id}`}
        selected={selected}
        onSelect={setSelected}
      />

      <Button
        onClick={() => onSelect(selected)}
        disabled={disabled || busy}
        className="mt-auto w-full"
      >
        {busy ? 'در حال اعمال…' : 'ارتقا به این طرح'}
      </Button>
    </div>
  );
}

function RenewSection({
  subscription,
  busy,
  onRenew,
}: {
  subscription: NonNullable<BillingOverview['subscription']>;
  busy: boolean;
  onRenew: (interval: PlanInterval) => void;
}) {
  const [selected, setSelected] = useState<PlanInterval>(initialInterval(subscription.interval));

  return (
    <div className="space-y-3 rounded-surface border-line border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarClock className="size-4 text-brand" aria-hidden />
            تمدید اشتراک
          </h3>
          <p className="text-xs text-muted-foreground">
            پایان دوره: {new Date(subscription.currentPeriodEnd).toLocaleDateString('fa-IR')}
          </p>
        </div>
        <Badge
          variant={subscription.canRenew ? 'success' : 'secondary'}
          className={`rounded-full px-3 py-1 ${
            subscription.canRenew ? 'bg-success/10' : 'bg-secondary'
          }`}
        >
          {faNumber(subscription.daysRemaining)} روز باقی مانده
        </Badge>
      </div>

      {subscription.canRenew ? (
        <>
          <PeriodSelector
            pricing={subscription}
            name="renew-period"
            selected={selected}
            onSelect={setSelected}
          />
          <Button onClick={() => onRenew(selected)} disabled={busy} className="w-full sm:w-auto">
            {busy ? 'در حال تمدید…' : 'تمدید اشتراک'}
          </Button>
        </>
      ) : (
        <Alert variant="info" title="زمان تمدید فرا نرسیده">
          تمدید اشتراک فقط در {faNumber(subscription.renewWindowDays)} روز آخر دوره امکان‌پذیر است.
        </Alert>
      )}
    </div>
  );
}

function PeriodSelector({
  pricing,
  name,
  selected,
  onSelect,
}: {
  pricing: PricingSource;
  name: string;
  selected: PlanInterval;
  onSelect: (interval: PlanInterval) => void;
}) {
  const table = priceTableOf(draftOf(pricing));

  return (
    <div className="space-y-1.5">
      {PERIODS.map((period) => {
        const price = priceForInterval(period.interval, table);
        const discount = discountOf(pricing, period.interval);
        const active = selected === period.interval;
        return (
          <label
            key={period.interval}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-control border px-3 py-2 text-xs transition-colors duration-(--motion) ease-motion ${
              active ? 'border-brand/50 bg-brand/10' : 'border-border hover:bg-accent'
            }`}
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name={name}
                checked={active}
                onChange={() => onSelect(period.interval)}
                className="size-4 accent-brand"
              />
              <span className="font-semibold">{period.label}</span>
            </span>
            <span className="flex items-center gap-2">
              {discount > 0 ? (
                <Badge variant="success" className="rounded-full bg-success/10 px-2 py-0.5">
                  {faPercent(discount)} تخفیف
                </Badge>
              ) : null}
              <span className="font-bold">{formatToman(price)}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-control bg-secondary px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-bold">{value}</p>
    </div>
  );
}

function draftOf(pricing: PricingSource): PricingDraft {
  return {
    monthlyPriceToman: String(pricing.monthlyPriceToman),
    quarterlyDiscount: String(pricing.quarterlyDiscount),
    semiAnnualDiscount: String(pricing.semiAnnualDiscount),
    yearlyDiscount: String(pricing.yearlyDiscount),
    payPerUseMarkup: String(pricing.payPerUseMarkup),
  };
}

function discountOf(pricing: PricingSource, interval: PlanInterval): number {
  switch (interval) {
    case 'QUARTERLY':
      return pricing.quarterlyDiscount;
    case 'SEMIANNUAL':
      return pricing.semiAnnualDiscount;
    case 'YEARLY':
      return pricing.yearlyDiscount;
    default:
      return 0;
  }
}

function initialInterval(interval: PlanInterval): PlanInterval {
  return interval === 'PAYG' ? 'MONTHLY' : interval;
}

function formatLimit(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'نامحدود';
  return faNumber(value);
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'عملیات ناموفق بود.';
}
