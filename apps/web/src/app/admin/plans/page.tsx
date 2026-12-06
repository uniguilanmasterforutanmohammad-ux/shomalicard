'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { LINK_TYPES, type LinkType, SocialIcon } from '@/lib/link-types';
import { priceForInterval, priceTableOf, type PricingDraft } from '@/lib/pricing';
import { useSession } from '@/lib/use-session';
import type { AdminPlan, FeatureKey, PlanInterval } from '@/lib/types';
import { faNumber, formatToman } from '@/lib/utils';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { AdminLoading } from '@/components/admin-loading';

const FEATURE_KEYS: FeatureKey[] = [
  'BUSINESS',
  'BUSINESS_CARD',
  'BIOLINK',
  'PROFILE_PAGE',
  'REVIEWS',
  'RATING',
  'PHOTO_UPLOAD',
  'LOGO_UPLOAD',
  'ANALYTICS',
  'CUSTOM_DOMAIN',
];

const FEATURE_LABELS: Record<FeatureKey, string> = {
  BUSINESS: 'تعداد کسب‌وکار (سقف)',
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

const INTERVAL_LABELS: Record<PlanInterval, string> = {
  MONTHLY: 'ماهانه',
  QUARTERLY: 'سه‌ماهه',
  SEMIANNUAL: 'شش‌ماهه',
  YEARLY: 'یک‌ساله',
  PAYG: 'مصرفی (PAYG)',
};

interface PlanFormState {
  id: string;
  code: string;
  name: string;
  description: string;
  interval: PlanInterval;
  isActive: boolean;
  features: Record<FeatureKey, boolean>;
  limits: Record<FeatureKey, string>;
  linkRules: Record<LinkType, { register: boolean; display: boolean }>;
}

type Tab = 'plans' | 'pricing';

export default function AdminPlansPage() {
  const session = useSession();
  const [plans, setPlans] = useState<AdminPlan[] | null>(null);
  const [defaultPlanId, setDefaultPlanId] = useState('');
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingDefault, setSavingDefault] = useState(false);
  const [tab, setTab] = useState<Tab>('plans');
  const [pricingDrafts, setPricingDrafts] = useState<Record<string, PricingDraft>>({});
  const [savingPricing, setSavingPricing] = useState<string | null>(null);
  const [syncingPayping, setSyncingPayping] = useState(false);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void load();
  }, [session]);

  async function load() {
    try {
      const [planRows, settings] = await Promise.all([api.adminPlans(), api.adminSettings()]);
      setPlans(planRows);
      const setting = settings.find((item) => item.key === 'defaultPlanId');
      setDefaultPlanId(typeof setting?.value === 'string' ? setting.value : '');
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }

  async function saveDefaultPlan() {
    setSavingDefault(true);
    setError(null);
    setNotice(null);
    try {
      await api.updateSetting('defaultPlanId', defaultPlanId);
      setNotice('طرح پیش‌فرض ذخیره شد.');
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSavingDefault(false);
    }
  }

  async function syncPayping() {
    setSyncingPayping(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.adminPaypingSync();
      setNotice(
        `همگام‌سازی پی‌پینگ: ${faNumber(result.created)} ساخته‌شده، ${faNumber(
          result.updated,
        )} به‌روزرسانی‌شده، ${faNumber(result.failed)} ناموفق.`,
      );
    } catch (syncError) {
      setError(messageOf(syncError));
    } finally {
      setSyncingPayping(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const input = {
        code: form.code.trim(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        interval: form.interval,
        isActive: form.isActive,
        allowedLinkTypes: LINK_TYPES.filter((meta) => form.linkRules[meta.id].register).map(
          (meta) => meta.id,
        ),
        linkRules: Object.fromEntries(
          LINK_TYPES.map((meta) => [meta.id, form.linkRules[meta.id]]),
        ) as Record<string, { register: boolean; display: boolean }>,
        features: FEATURE_KEYS.map((feature) => ({
          feature,
          enabled: form.features[feature],
        })),
        limits: FEATURE_KEYS.map((feature) => ({
          feature,
          limit:
            form.limits[feature].trim() === '' ? null : Math.max(Number(form.limits[feature]), 0),
        })),
      };
      if (form.id) await api.updatePlan(form.id, input);
      else await api.createPlan(input);
      setForm(emptyForm());
      await load();
    } catch (submitError) {
      setError(messageOf(submitError));
    } finally {
      setBusy(false);
    }
  }

  async function remove(plan: AdminPlan) {
    if (!window.confirm(`طرح «${plan.name}» حذف شود؟`)) return;
    setError(null);
    try {
      await api.deletePlan(plan.id);
      await load();
    } catch (removeError) {
      setError(messageOf(removeError));
    }
  }

  function pricingDraftOf(plan: AdminPlan): PricingDraft {
    return (
      pricingDrafts[plan.id] ?? {
        monthlyPriceToman: String(plan.monthlyPriceToman),
        quarterlyDiscount: String(plan.quarterlyDiscount),
        semiAnnualDiscount: String(plan.semiAnnualDiscount),
        yearlyDiscount: String(plan.yearlyDiscount),
        payPerUseMarkup: String(plan.payPerUseMarkup),
      }
    );
  }

  function updatePricingDraft(plan: AdminPlan, field: keyof PricingDraft, value: string) {
    setPricingDrafts((current) => ({
      ...current,
      [plan.id]: { ...pricingDraftOf(plan), [field]: value },
    }));
  }

  async function savePricing(plan: AdminPlan) {
    const draft = pricingDraftOf(plan);
    setSavingPricing(plan.id);
    setError(null);
    setNotice(null);
    try {
      await api.updatePlan(plan.id, {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        interval: plan.interval,
        isActive: plan.isActive,
        monthlyPriceToman: Math.max(0, Number(draft.monthlyPriceToman) || 0),
        quarterlyDiscount: Number(draft.quarterlyDiscount) || 0,
        semiAnnualDiscount: Number(draft.semiAnnualDiscount) || 0,
        yearlyDiscount: Number(draft.yearlyDiscount) || 0,
        payPerUseMarkup: Number(draft.payPerUseMarkup) || 0,
      });
      setNotice(`قیمت‌های «${plan.name}» ذخیره شد.`);
      setPricingDrafts((current) => {
        const next = { ...current };
        delete next[plan.id];
        return next;
      });
      await load();
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSavingPricing(null);
    }
  }

  function edit(plan: AdminPlan) {
    setForm({
      id: plan.id,
      code: plan.code,
      name: plan.name,
      description: plan.description ?? '',
      interval: plan.interval,
      isActive: plan.isActive,
      features: Object.fromEntries(
        FEATURE_KEYS.map((feature) => [
          feature,
          plan.features.find((item) => item.feature === feature)?.enabled ?? false,
        ]),
      ) as Record<FeatureKey, boolean>,
      limits: Object.fromEntries(
        FEATURE_KEYS.map((feature) => [
          feature,
          plan.limits.find((item) => item.feature === feature)?.limit?.toString() ?? '',
        ]),
      ) as Record<FeatureKey, string>,
      linkRules: rulesFromPlan(plan),
    });
  }

  if (session.status === 'loading') {
    return <Loading />;
  }
  if (session.status === 'error') {
    return <LoginRequired message={session.message} />;
  }
  if (session.user.role !== 'ADMIN') {
    return <Forbidden />;
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">طرح‌ها و محدودیت‌ها</h1>
        <p className="text-sm text-muted-foreground">
          قابلیت‌ها و سقف استفاده هر طرح را تعیین کنید. مقدار خالی در محدودیت یعنی نامحدود. سقف
          «تعداد کسب‌وکار» برای هر مالک اعمال می‌شود. برای هر نوع لینک به‌صورت جداگانه مشخص می‌کنید
          کاربر بتواند آن را ثبت کند و/یا در صفحه عمومی نمایش داده شود؛ نمایش تلفن، واتساپ، وب‌سایت
          و ایمیل هم از همین تنظیم پیروی می‌کند.
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(
            [
              { key: 'plans', label: 'طرح‌ها' },
              { key: 'pricing', label: 'قیمت‌ها' },
            ] as { key: Tab; label: string }[]
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={[
                'focus-ring whitespace-nowrap rounded-full px-4 py-1.5 text-sm transition',
                tab === item.key
                  ? 'bg-primary font-bold text-primary-foreground'
                  : 'border border-border text-muted-foreground hover:border-brand/40 hover:text-foreground',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={syncPayping}
          disabled={syncingPayping}
          className={secondaryButton}
        >
          <RefreshCw className={`size-4 ${syncingPayping ? 'animate-spin' : ''}`} aria-hidden />
          {syncingPayping ? 'در حال همگام‌سازی…' : 'همگام‌سازی با پی‌پینگ'}
        </button>
      </div>

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {notice}
        </div>
      ) : null}
      {error ? <ErrorBox message={error} /> : null}

      {tab === 'plans' ? (
        <>
          <section className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <h2 className="font-bold">طرح پیش‌فرض</h2>
              <p className="text-xs text-muted-foreground">
                برای کسب‌وکارهای بدون اشتراک فعال اعمال می‌شود. خالی یعنی بدون محدودیت پایه.
              </p>
            </div>
            <select
              value={defaultPlanId}
              onChange={(event) => setDefaultPlanId(event.target.value)}
              className="focus-ring min-w-48 rounded-field border-line-field border-input bg-field shadow-field px-3 py-2 text-sm outline-none"
            >
              <option value="">بدون طرح پیش‌فرض</option>
              {(plans ?? []).map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={saveDefaultPlan}
              disabled={savingDefault}
              className={secondaryButton}
            >
              {savingDefault ? 'در حال ذخیره…' : 'ذخیره پیش‌فرض'}
            </button>
          </section>

          <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <form onSubmit={submit} className="card-surface space-y-4 p-5">
              <h2 className="text-lg font-bold">{form.id ? 'ویرایش طرح' : 'طرح جدید'}</h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="کد طرح" required>
                  <input
                    required
                    dir="ltr"
                    pattern="[a-z0-9-]+"
                    value={form.code}
                    onChange={(event) => setForm({ ...form, code: event.target.value })}
                    className={inputClass}
                    placeholder="monthly"
                  />
                </Field>
                <Field label="نام طرح" required>
                  <input
                    required
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    className={inputClass}
                    placeholder="ماهانه"
                  />
                </Field>
                <Field label="دوره">
                  <select
                    value={form.interval}
                    onChange={(event) =>
                      setForm({ ...form, interval: event.target.value as PlanInterval })
                    }
                    className={inputClass}
                  >
                    {(Object.keys(INTERVAL_LABELS) as PlanInterval[]).map((interval) => (
                      <option key={interval} value={interval}>
                        {INTERVAL_LABELS[interval]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <p className="rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
                قیمت‌گذاری اشتراک در تب «قیمت‌ها» انجام می‌شود؛ با تعیین قیمت ماهانه و درصد
                تخفیف‌ها، قیمت هر دوره خودکار محاسبه می‌شود.
              </p>

              <Field label="توضیحات">
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  className={inputClass}
                />
              </Field>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-secondary px-3 py-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
                  className="size-4 accent-brand"
                />
                طرح فعال باشد
              </label>

              <div className="space-y-2">
                <h3 className="text-sm font-bold">قابلیت‌ها و محدودیت‌ها</h3>
                <div className="overflow-hidden rounded-xl border border-border">
                  <div className="grid grid-cols-[1fr_auto_7rem] gap-2 bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground">
                    <span>قابلیت</span>
                    <span>فعال</span>
                    <span>سقف</span>
                  </div>
                  {FEATURE_KEYS.map((feature) => (
                    <div
                      key={feature}
                      className="grid grid-cols-[1fr_auto_7rem] items-center gap-2 border-t border-border px-3 py-2 text-sm"
                    >
                      <span>{FEATURE_LABELS[feature]}</span>
                      <input
                        type="checkbox"
                        checked={form.features[feature]}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            features: { ...form.features, [feature]: event.target.checked },
                          })
                        }
                        className="size-4 accent-brand"
                      />
                      <input
                        type="number"
                        min={0}
                        value={form.limits[feature]}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            limits: { ...form.limits, [feature]: event.target.value },
                          })
                        }
                        className="focus-ring w-full rounded-field border-line-field border-input bg-field px-2 py-1 text-xs outline-none"
                        placeholder="نامحدود"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold">لینک‌ها و راه‌های تماس</h3>
                <p className="text-xs text-muted-foreground">
                  برای هر لینک مشخص کنید کاربر بتواند آن را ثبت کند و/یا در صفحه عمومی نمایش داده
                  شود. نمایش تلفن، واتساپ، وب‌سایت و ایمیل هم از همین‌جا کنترل می‌شود.
                </p>
                <div className="overflow-hidden rounded-xl border border-border">
                  <div className="grid grid-cols-[1fr_auto_auto] gap-2 bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground">
                    <span>نوع لینک</span>
                    <span>ثبت توسط کاربر</span>
                    <span>نمایش عمومی</span>
                  </div>
                  {LINK_TYPES.map((meta) => (
                    <div
                      key={meta.id}
                      className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-t border-border px-3 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <SocialIcon type={meta.id} className="size-4 text-brand" />
                        {meta.label}
                      </span>
                      <input
                        type="checkbox"
                        checked={form.linkRules[meta.id].register}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            linkRules: {
                              ...form.linkRules,
                              [meta.id]: {
                                ...form.linkRules[meta.id],
                                register: event.target.checked,
                              },
                            },
                          })
                        }
                        className="size-4 accent-brand"
                        aria-label={`ثبت ${meta.label}`}
                      />
                      <input
                        type="checkbox"
                        checked={form.linkRules[meta.id].display}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            linkRules: {
                              ...form.linkRules,
                              [meta.id]: {
                                ...form.linkRules[meta.id],
                                display: event.target.checked,
                              },
                            },
                          })
                        }
                        className="size-4 accent-brand"
                        aria-label={`نمایش ${meta.label}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button type="submit" disabled={busy} className={primaryButton}>
                  {busy ? 'در حال ذخیره…' : form.id ? 'ذخیره تغییرات' : 'ساخت طرح'}
                </button>
                {form.id ? (
                  <button
                    type="button"
                    onClick={() => setForm(emptyForm())}
                    className={secondaryButton}
                  >
                    انصراف
                  </button>
                ) : null}
              </div>
            </form>

            <div className="space-y-3">
              {plans === null ? (
                <div className="card-surface grid min-h-32 place-items-center p-6 text-sm text-muted-foreground">
                  در حال بارگذاری…
                </div>
              ) : plans.length === 0 ? (
                <div className="card-surface px-6 py-12 text-center text-sm text-muted-foreground">
                  هنوز طرحی ساخته نشده است.
                </div>
              ) : (
                plans.map((plan) => (
                  <article key={plan.id} className="card-surface space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold">
                          {plan.name}
                          {!plan.isActive ? (
                            <span className="me-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                              غیرفعال
                            </span>
                          ) : null}
                        </h3>
                        <p className="text-xs text-muted-foreground" dir="ltr">
                          {plan.code} · {INTERVAL_LABELS[plan.interval]}
                        </p>
                      </div>
                      <span className="rounded-full bg-brand/10 px-2 py-1 text-xs font-bold text-brand ">
                        {formatToman(plan.priceToman)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="rounded-full bg-secondary px-2 py-1">
                        {plan.features.filter((feature) => feature.enabled).length} قابلیت فعال
                      </span>
                      <span className="rounded-full bg-secondary px-2 py-1">
                        {(() => {
                          const rules = rulesFromPlan(plan);
                          const registerCount = LINK_TYPES.filter(
                            (meta) => rules[meta.id].register,
                          ).length;
                          const displayCount = LINK_TYPES.filter(
                            (meta) => rules[meta.id].display,
                          ).length;
                          return `${faNumber(registerCount)} لینک قابل ثبت · ${faNumber(
                            displayCount,
                          )} لینک نمایشی`;
                        })()}
                      </span>
                      <span className="rounded-full bg-secondary px-2 py-1">
                        {faNumber(plan.subscriberCount)} کاربر
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => edit(plan)} className={secondaryButton}>
                        ویرایش
                      </button>
                      <button type="button" onClick={() => remove(plan)} className={dangerButton}>
                        حذف
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </>
      ) : (
        <PricingSection
          plans={plans}
          draftOf={pricingDraftOf}
          onChange={updatePricingDraft}
          onSave={savePricing}
          savingId={savingPricing}
        />
      )}
    </div>
  );
}

function PricingSection({
  plans,
  draftOf,
  onChange,
  onSave,
  savingId,
}: {
  plans: AdminPlan[] | null;
  draftOf: (plan: AdminPlan) => PricingDraft;
  onChange: (plan: AdminPlan, field: keyof PricingDraft, value: string) => void;
  onSave: (plan: AdminPlan) => void;
  savingId: string | null;
}) {
  if (plans === null) {
    return (
      <div className="card-surface grid min-h-32 place-items-center p-6 text-sm text-muted-foreground">
        در حال بارگذاری…
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <div className="card-surface px-6 py-12 text-center text-sm text-muted-foreground">
        ابتدا از تب «طرح‌ها» یک طرح بسازید تا قیمت‌گذاری آن را تنظیم کنید.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {plans.map((plan) => {
        const draft = draftOf(plan);
        const table = priceTableOf(draft);
        const effective = priceForInterval(plan.interval, table);
        return (
          <article key={plan.id} className="card-surface space-y-4 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-bold">
                  {plan.name}
                  {!plan.isActive ? (
                    <span className="me-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                      غیرفعال
                    </span>
                  ) : null}
                </h2>
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {plan.code}
                </p>
              </div>
              <span className="rounded-full bg-secondary px-2 py-1 text-xs font-bold text-muted-foreground">
                {INTERVAL_LABELS[plan.interval]}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Field label="قیمت ماهانه (تومان)">
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={draft.monthlyPriceToman}
                    onChange={(event) => onChange(plan, 'monthlyPriceToman', event.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>
              <Field label="تخفیف سه‌ماهه (%)">
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={draft.quarterlyDiscount}
                  onChange={(event) => onChange(plan, 'quarterlyDiscount', event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="تخفیف شش‌ماهه (%)">
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={draft.semiAnnualDiscount}
                  onChange={(event) => onChange(plan, 'semiAnnualDiscount', event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="تخفیف سالانه (%)">
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={draft.yearlyDiscount}
                  onChange={(event) => onChange(plan, 'yearlyDiscount', event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="افزایش مصرفی (%)">
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={draft.payPerUseMarkup}
                  onChange={(event) => onChange(plan, 'payPerUseMarkup', event.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="rounded-xl bg-secondary p-3 text-xs">
              <p className="mb-2 font-semibold text-muted-foreground">قیمت‌های محاسبه‌شده خودکار</p>
              <div className="grid grid-cols-2 gap-1.5">
                <PriceRow
                  label="ماهانه"
                  value={table.monthly}
                  active={plan.interval === 'MONTHLY'}
                />
                <PriceRow
                  label="سه‌ماهه"
                  value={table.quarterly}
                  active={plan.interval === 'QUARTERLY'}
                />
                <PriceRow
                  label="شش‌ماهه"
                  value={table.semiAnnual}
                  active={plan.interval === 'SEMIANNUAL'}
                />
                <PriceRow label="سالانه" value={table.yearly} active={plan.interval === 'YEARLY'} />
                <PriceRow label="مصرفی" value={table.payPerUse} active={plan.interval === 'PAYG'} />
                <span className="text-muted-foreground">
                  معادل ساعتی مصرفی: {formatToman(table.hourlyPerUse)}
                </span>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                دوره‌ای = ماهانه × تعداد ماه × (۱ − درصد تخفیف) و مصرفی = ماهانه × (۱ + درصد
                افزایش)؛ معادل ساعتی آن تقسیم بر ۷۲۰ نمایش داده می‌شود.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">
                قیمت مؤثر این طرح: <strong className="text-brand">{formatToman(effective)}</strong>
              </span>
              <button
                type="button"
                onClick={() => onSave(plan)}
                disabled={savingId === plan.id}
                className={primaryButton}
              >
                {savingId === plan.id ? 'در حال ذخیره…' : 'ذخیره قیمت‌ها'}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function PriceRow({ label, value, active }: { label: string; value: number; active: boolean }) {
  return (
    <span
      className={
        active ? 'rounded-lg bg-brand/10 px-2 py-1 font-bold text-brand ' : 'text-muted-foreground'
      }
    >
      {label}: {faNumber(value)}
    </span>
  );
}

function emptyForm(): PlanFormState {
  return {
    id: '',
    code: '',
    name: '',
    description: '',
    interval: 'MONTHLY',
    isActive: true,
    features: Object.fromEntries(FEATURE_KEYS.map((feature) => [feature, false])) as Record<
      FeatureKey,
      boolean
    >,
    limits: Object.fromEntries(FEATURE_KEYS.map((feature) => [feature, ''])) as Record<
      FeatureKey,
      string
    >,
    linkRules: defaultLinkRules(),
  };
}

function defaultLinkRules(): Record<LinkType, { register: boolean; display: boolean }> {
  return Object.fromEntries(
    LINK_TYPES.map((meta) => [meta.id, { register: true, display: true }]),
  ) as Record<LinkType, { register: boolean; display: boolean }>;
}

function rulesFromPlan(plan: AdminPlan): Record<LinkType, { register: boolean; display: boolean }> {
  const rules = defaultLinkRules();
  if (plan.linkRules) {
    for (const meta of LINK_TYPES) {
      const rule = plan.linkRules[meta.id];
      if (rule)
        rules[meta.id] = { register: Boolean(rule.register), display: Boolean(rule.display) };
    }
    return rules;
  }
  if (plan.allowedLinkTypes.length > 0) {
    for (const meta of LINK_TYPES) {
      const allowed = plan.allowedLinkTypes.includes(meta.id);
      rules[meta.id] = { register: allowed, display: allowed };
    }
  }
  return rules;
}

const inputClass =
  'focus-ring w-full rounded-field border-line-field border-input bg-field shadow-field px-4 py-3 text-sm outline-none';
const primaryButton =
  'focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60';
const secondaryButton =
  'focus-ring rounded-full border border-border px-4 py-2 text-xs text-muted-foreground transition hover:border-brand/40 hover:text-foreground';
const dangerButton =
  'focus-ring rounded-full border border-border px-4 py-2 text-xs text-muted-foreground transition hover:border-destructive/40 hover:text-destructive';

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold">
        {label}
        {required ? <span className="text-brand"> *</span> : null}
      </span>
      {children}
    </label>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
    </div>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'عملیات ناموفق بود.';
}

function Loading() {
  return <AdminLoading />;
}

function LoginRequired({ message }: { message: string }) {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">برای مدیریت وارد شوید</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link
        href="/auth"
        className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
      >
        ورود به حساب
      </Link>
    </div>
  );
}

function Forbidden() {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">دسترسی مدیر لازم است</h1>
      <p className="text-sm text-muted-foreground">این بخش فقط برای مدیران پلتفرم در دسترس است.</p>
      <Link
        href="/dashboard"
        className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
      >
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
