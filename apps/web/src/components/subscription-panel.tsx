'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, Check, CreditCard, Sparkles } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { priceForInterval, priceTableOf, type PricingDraft } from '@/lib/pricing';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, faNumber, faPercent, formatToman } from '@/lib/utils';
import type { BillingOverview, BillingPlan, FeatureKey, PlanInterval } from '@/lib/types';
import { PaymentMethods, type PaymentMethod } from '@/components/payment-methods';

const PERIODS: { interval: PlanInterval; label: string; short: string }[] = [
  { interval: 'MONTHLY', label: 'ماهانه', short: 'ماه' },
  { interval: 'QUARTERLY', label: 'سه‌ماهه', short: 'سه‌ماه' },
  { interval: 'SEMIANNUAL', label: 'شش‌ماهه', short: 'شش‌ماه' },
  { interval: 'YEARLY', label: 'سالانه', short: 'سال' },
];

const FEATURE_LABELS: Record<FeatureKey, string> = {
  BUSINESS: 'کسب‌وکار',
  BUSINESS_CARD: 'کارت ویزیت',
  BIOLINK: 'بیولینک',
  PROFILE_PAGE: 'صفحه اختصاصی',
  CONTACT_INFO: 'نمایش راه‌های تماس',
  REVIEWS: 'نظرات',
  RATING: 'امتیاز ستاره‌ای',
  PHOTO_UPLOAD: 'آپلود عکس',
  LOGO_UPLOAD: 'آپلود لوگو',
  ANALYTICS: 'آمار بازدید',
  CUSTOM_DOMAIN: 'دامنه اختصاصی',
};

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
  const [period, setPeriod] = useState<PlanInterval>('MONTHLY');
  const [wallet, setWallet] = useState<{ balanceToman: number; enabled: boolean } | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('wallet');
  const [pendingPlan, setPendingPlan] = useState<{
    plan: BillingPlan;
    interval: PlanInterval;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (payment === 'success') {
      setNotice('پرداخت با موفقیت انجام شد و طرح شما به‌روزرسانی شد.');
    } else if (payment === 'failed') {
      setError(params.get('message') ?? 'پرداخت ناموفق بود یا لغو شد.');
    }
    Promise.all([api.billingOverview(), api.walletOverview()])
      .then(([data, walletData]) => {
        if (cancelled) return;
        setOverview(data);
        setWallet({ balanceToman: walletData.balanceToman, enabled: walletData.settings.enabled });
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(messageOf(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function upgrade(planId: string, interval: PlanInterval, useWallet: boolean) {
    setBusyKey(`upgrade:${planId}`);
    setError(null);
    setNotice(null);
    try {
      const result = await api.upgradePlan(planId, interval, useWallet);
      if (!result.applied) {
        window.location.assign(result.gatewayUrl);
        return;
      }
      const next = await api.billingOverview();
      setOverview(next);
      setNotice('طرح شما ارتقا یافت.');
      setPendingPlan(null);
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
      const result = await api.renewPlan(interval, method === 'wallet');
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

  const plans = overview?.plans ?? [];
  const recommendedId = plans[Math.min(1, Math.max(0, plans.length - 1))]?.id ?? null;

  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <CreditCard className="size-5 text-brand" aria-hidden />
              وضعیت اشتراک
            </h2>
            <p className="text-sm text-muted-foreground">طرح فعلی، محدودیت‌ها و مصرف شما</p>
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="کسب‌وکارهای شما"
              value={`${faNumber(overview.usage.businesses)} از ${formatLimit(overview.usage.maxBusinesses)}`}
            />
            <Stat label="کارت ویزیت" value={formatLimit(overview.limits.BUSINESS_CARD)} />
            <Stat label="بیولینک" value={formatLimit(overview.limits.BIOLINK)} />
            <Stat label="صفحه اختصاصی" value={formatLimit(overview.limits.PROFILE_PAGE)} />
          </div>
        )}
      </Card>

      {overview ? (
        <Card className="space-y-5 p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                <Sparkles className="size-5 text-brand" aria-hidden />
                قیمتی ساده، بدون غافلگیری
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                دوره پرداخت را انتخاب کنید؛ تخفیف دوره‌های بلندتر به‌صورت خودکار اعمال می‌شود.
              </p>
            </div>
            <div className="rounded-full bg-secondary p-1">
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
                {PERIODS.map((item) => {
                  const active = period === item.interval;
                  const discount = discountOf(plans[0] ?? pricingSourceOf(overview), item.interval);
                  return (
                    <button
                      key={item.interval}
                      type="button"
                      onClick={() => setPeriod(item.interval)}
                      className={cn(
                        'focus-ring rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
                        active
                          ? 'bg-card text-foreground shadow-control'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {item.label}
                      {discount > 0 ? (
                        <span className="ms-1 text-[10px] text-success">{faPercent(discount)}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {plans.length === 0 ? (
            <Alert variant="info" title="طرحی برای نمایش وجود ندارد" />
          ) : (
            <div className="grid items-stretch gap-4 lg:grid-cols-3">
              {plans.map((plan) => (
                <PlanPricingCard
                  key={plan.id}
                  plan={plan}
                  period={period}
                  recommended={plan.id === recommendedId}
                  current={overview.plan?.id === plan.id}
                  busy={busyKey === `upgrade:${plan.id}`}
                  disabled={busyKey !== null || !plan.upgradable}
                  onSelect={() => setPendingPlan({ plan, interval: period })}
                />
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            با انتخاب یک طرح، اشتراک همه کسب‌وکارهای شما به‌روزرسانی می‌شود. تنزل طرح امکان‌پذیر
            نیست.
          </p>
        </Card>
      ) : null}

      {overview?.subscription ? (
        <RenewSection
          subscription={overview.subscription}
          busy={busyKey === 'renew'}
          walletBalance={wallet?.balanceToman ?? 0}
          walletEnabled={wallet?.enabled ?? false}
          method={method}
          onMethodChange={setMethod}
          onRenew={renew}
        />
      ) : null}

      <Dialog
        open={pendingPlan !== null}
        onOpenChange={(open) => {
          if (!open && busyKey === null) setPendingPlan(null);
        }}
        title={pendingPlan ? `پرداخت طرح ${pendingPlan.plan.name}` : undefined}
        description={
          pendingPlan
            ? `مبلغ قابل پرداخت: ${formatToman(
                priceForInterval(pendingPlan.interval, priceTableOf(draftOf(pendingPlan.plan))),
              )}`
            : undefined
        }
        footer={
          pendingPlan ? (
            <>
              <Button
                onClick={() => {
                  const price = priceForInterval(
                    pendingPlan.interval,
                    priceTableOf(draftOf(pendingPlan.plan)),
                  );
                  const canUseWallet =
                    Boolean(wallet?.enabled) && (wallet?.balanceToman ?? 0) >= price;
                  void upgrade(
                    pendingPlan.plan.id,
                    pendingPlan.interval,
                    method === 'wallet' && canUseWallet,
                  );
                }}
                disabled={busyKey !== null}
              >
                {busyKey ? 'در حال پرداخت…' : 'پرداخت و فعال‌سازی'}
              </Button>
              <Button
                variant="outline"
                onClick={() => setPendingPlan(null)}
                disabled={busyKey !== null}
              >
                انصراف
              </Button>
            </>
          ) : null
        }
      >
        {pendingPlan ? (
          <PaymentMethods
            amountToman={priceForInterval(
              pendingPlan.interval,
              priceTableOf(draftOf(pendingPlan.plan)),
            )}
            walletBalance={wallet?.balanceToman ?? 0}
            walletEnabled={wallet?.enabled ?? false}
            value={method}
            onChange={setMethod}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function PlanPricingCard({
  plan,
  period,
  recommended,
  current,
  busy,
  disabled,
  onSelect,
}: {
  plan: BillingPlan;
  period: PlanInterval;
  recommended: boolean;
  current: boolean;
  busy: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const price = priceForInterval(period, priceTableOf(draftOf(plan)));
  const periodLabel = PERIODS.find((item) => item.interval === period)?.short ?? 'ماه';
  const benefits = planBenefits(plan);

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-surface border p-5 transition-shadow',
        recommended
          ? 'border-brand/50 bg-[linear-gradient(180deg,color-mix(in_oklch,var(--brand)_10%,transparent),transparent_55%)] shadow-overlay'
          : 'border-border bg-card shadow-surface',
      )}
    >
      {recommended ? (
        <Badge
          variant="brand"
          className="absolute -top-3 start-4 rounded-full bg-brand px-3 py-1 text-brand-foreground shadow-control"
        >
          پیشنهادی
        </Badge>
      ) : null}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold">{plan.name}</h3>
          {current ? (
            <Badge variant="success" className="rounded-full bg-success/10 px-2 py-0.5">
              طرح فعلی
            </Badge>
          ) : null}
        </div>
        <p className="min-h-10 text-xs leading-6 text-muted-foreground">
          {plan.description ?? 'مناسب برای رشد کسب‌وکار شما'}
        </p>
      </div>

      <div className="mt-4 border-y border-border py-4">
        <p className="text-3xl font-black tracking-tight">
          {formatToman(price)}
          <span className="ms-1 text-xs font-medium text-muted-foreground">
            تومان / {periodLabel}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {plan.businessLimit === null
            ? 'کسب‌وکار نامحدود'
            : `تا ${faNumber(plan.businessLimit)} کسب‌وکار`}
        </p>
      </div>

      <ul className="mt-4 flex-1 space-y-2 text-sm">
        {benefits.map((benefit) => (
          <li key={benefit} className="flex items-start gap-2">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success/10 text-success">
              <Check className="size-3.5" aria-hidden />
            </span>
            <span className="leading-6">{benefit}</span>
          </li>
        ))}
      </ul>

      <Button
        onClick={onSelect}
        disabled={disabled || busy || current}
        variant={recommended ? 'default' : 'outline'}
        className="mt-5 w-full"
      >
        {busy ? 'در حال اعمال…' : current ? 'طرح فعلی شما' : `انتخاب ${plan.name}`}
      </Button>
    </div>
  );
}

function RenewSection({
  subscription,
  busy,
  walletBalance,
  walletEnabled,
  method,
  onMethodChange,
  onRenew,
}: {
  subscription: NonNullable<BillingOverview['subscription']>;
  busy: boolean;
  walletBalance: number;
  walletEnabled: boolean;
  method: PaymentMethod;
  onMethodChange: (method: PaymentMethod) => void;
  onRenew: (interval: PlanInterval) => void;
}) {
  const [selected, setSelected] = useState<PlanInterval>(initialInterval(subscription.interval));

  return (
    <Card className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <CalendarClock className="size-5 text-brand" aria-hidden />
            تمدید اشتراک
          </h2>
          <p className="text-xs text-muted-foreground">
            پایان دوره: {new Date(subscription.currentPeriodEnd).toLocaleDateString('fa-IR')}
          </p>
        </div>
        <Badge
          variant={subscription.canRenew ? 'success' : 'secondary'}
          className={cn(
            'rounded-full px-3 py-1',
            subscription.canRenew ? 'bg-success/10' : 'bg-secondary',
          )}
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
          <PaymentMethods
            amountToman={priceForInterval(selected, priceTableOf(draftOf(subscription)))}
            walletBalance={walletBalance}
            walletEnabled={walletEnabled}
            value={method}
            onChange={onMethodChange}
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
    </Card>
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
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {PERIODS.map((period) => {
        const price = priceForInterval(period.interval, table);
        const discount = discountOf(pricing, period.interval);
        const active = selected === period.interval;
        return (
          <label
            key={period.interval}
            className={cn(
              'flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-control border px-3 py-2 text-xs transition-colors',
              active ? 'border-brand/50 bg-brand/10' : 'border-border hover:bg-accent',
            )}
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
                  {faPercent(discount)}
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

function planBenefits(plan: BillingPlan): string[] {
  const benefits: string[] = [];
  benefits.push(
    plan.businessLimit === null
      ? 'کسب‌وکار نامحدود'
      : `تا ${faNumber(plan.businessLimit)} کسب‌وکار`,
  );
  const limitFor = (feature: FeatureKey) =>
    plan.limits.find((item) => item.feature === feature)?.limit;
  const cardLimit = limitFor('BUSINESS_CARD');
  const bioLimit = limitFor('BIOLINK');
  benefits.push(
    cardLimit === null || cardLimit === undefined
      ? 'کارت ویزیت نامحدود'
      : `${faNumber(cardLimit)} کارت ویزیت`,
  );
  benefits.push(
    bioLimit === null || bioLimit === undefined
      ? 'بیولینک نامحدود'
      : `${faNumber(bioLimit)} بیولینک`,
  );
  for (const feature of plan.features) {
    if (!feature.enabled || feature.feature === 'CONTACT_INFO') continue;
    if (['BUSINESS', 'BUSINESS_CARD', 'BIOLINK'].includes(feature.feature)) continue;
    benefits.push(FEATURE_LABELS[feature.feature]);
    if (benefits.length >= 6) break;
  }
  return benefits;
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

function pricingSourceOf(overview: BillingOverview): PricingSource {
  return (
    overview.plan ?? {
      monthlyPriceToman: 0,
      quarterlyDiscount: 0,
      semiAnnualDiscount: 0,
      yearlyDiscount: 0,
      payPerUseMarkup: 0,
    }
  );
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
