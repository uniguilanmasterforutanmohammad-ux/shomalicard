'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { AdminCategory, AdminCity } from '@/lib/types';
import { ArrowRight } from 'lucide-react';

type Tab = 'cities' | 'categories';

export default function AdminCatalogPage() {
  const session = useSession();
  const [tab, setTab] = useState<Tab>('cities');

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
        <h1 className="text-2xl font-extrabold">شهرها و دسته‌بندی‌ها</h1>
        <p className="text-sm text-muted-foreground">
          این موارد در فیلترهای دایرکتوری و فرم ساخت کسب‌وکار نمایش داده می‌شوند.
        </p>
      </header>

      <div className="flex gap-2">
        {(['cities', 'categories'] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setTab(option)}
            className={`focus-ring rounded-full px-4 py-2 text-sm font-bold transition ${
              tab === option
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            {option === 'cities' ? 'شهرها' : 'دسته‌بندی‌ها'}
          </button>
        ))}
      </div>

      {tab === 'cities' ? <CityManager /> : <CategoryManager />}
    </div>
  );
}

function CityManager() {
  const [items, setItems] = useState<AdminCity[] | null>(null);
  const [form, setForm] = useState(emptyCityForm());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    try {
      setItems(await api.adminCities());
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const input = {
        name: form.name.trim(),
        province: form.province.trim() || null,
        slug: form.slug.trim() || undefined,
        isActive: form.isActive,
      };
      if (form.id) await api.updateCity(form.id, input);
      else await api.createCity(input);
      setForm(emptyCityForm());
      await load();
    } catch (submitError) {
      setError(messageOf(submitError));
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: AdminCity) {
    if (!window.confirm(`شهر «${item.name}» حذف شود؟`)) return;
    setError(null);
    try {
      await api.deleteCity(item.id);
      await load();
    } catch (removeError) {
      setError(messageOf(removeError));
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <form onSubmit={submit} className="card-surface space-y-3 p-5">
        <h2 className="text-lg font-bold">{form.id ? 'ویرایش شهر' : 'شهر جدید'}</h2>
        <Field label="نام شهر" required>
          <input
            required
            minLength={2}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="استان">
          <input
            value={form.province}
            onChange={(event) => setForm({ ...form, province: event.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="slug" hint="اختیاری">
          <input
            dir="ltr"
            value={form.slug}
            onChange={(event) => setForm({ ...form, slug: event.target.value })}
            className={inputClass}
          />
        </Field>
        <ActiveToggle
          checked={form.isActive}
          onChange={(isActive) => setForm({ ...form, isActive })}
        />
        {error ? <ErrorBox message={error} /> : null}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'در حال ذخیره…' : form.id ? 'ذخیره' : 'افزودن شهر'}
          </button>
          {form.id ? (
            <button
              type="button"
              onClick={() => setForm(emptyCityForm())}
              className={secondaryButton}
            >
              انصراف
            </button>
          ) : null}
        </div>
      </form>

      <div className="card-surface divide-y divide-border">
        <div className="flex items-center justify-between p-4">
          <h2 className="font-bold">شهرها</h2>
          <span className="text-xs text-muted-foreground">{items?.length ?? 0} مورد</span>
        </div>
        {items === null ? (
          <p className="p-6 text-center text-sm text-muted-foreground">در حال بارگذاری…</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">شهری ثبت نشده است.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div>
                <p className="font-semibold">
                  {item.name}
                  {!item.isActive ? (
                    <span className="me-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                      غیرفعال
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {item.slug} · {item._count.businesses} کسب‌وکار
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      id: item.id,
                      name: item.name,
                      province: item.province ?? '',
                      slug: item.slug,
                      isActive: item.isActive,
                    })
                  }
                  className={secondaryButton}
                >
                  ویرایش
                </button>
                <button type="button" onClick={() => remove(item)} className={dangerButton}>
                  حذف
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function CategoryManager() {
  const [items, setItems] = useState<AdminCategory[] | null>(null);
  const [form, setForm] = useState(emptyCategoryForm());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    try {
      setItems(await api.adminCategories());
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const input = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        isActive: form.isActive,
      };
      if (form.id) await api.updateCategory(form.id, input);
      else await api.createCategory(input);
      setForm(emptyCategoryForm());
      await load();
    } catch (submitError) {
      setError(messageOf(submitError));
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: AdminCategory) {
    if (!window.confirm(`دسته‌بندی «${item.name}» حذف شود؟`)) return;
    setError(null);
    try {
      await api.deleteCategory(item.id);
      await load();
    } catch (removeError) {
      setError(messageOf(removeError));
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <form onSubmit={submit} className="card-surface space-y-3 p-5">
        <h2 className="text-lg font-bold">{form.id ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}</h2>
        <Field label="نام دسته‌بندی" required>
          <input
            required
            minLength={2}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="slug" hint="اختیاری">
          <input
            dir="ltr"
            value={form.slug}
            onChange={(event) => setForm({ ...form, slug: event.target.value })}
            className={inputClass}
          />
        </Field>
        <ActiveToggle
          checked={form.isActive}
          onChange={(isActive) => setForm({ ...form, isActive })}
        />
        {error ? <ErrorBox message={error} /> : null}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'در حال ذخیره…' : form.id ? 'ذخیره' : 'افزودن دسته‌بندی'}
          </button>
          {form.id ? (
            <button
              type="button"
              onClick={() => setForm(emptyCategoryForm())}
              className={secondaryButton}
            >
              انصراف
            </button>
          ) : null}
        </div>
      </form>

      <div className="card-surface divide-y divide-border">
        <div className="flex items-center justify-between p-4">
          <h2 className="font-bold">دسته‌بندی‌ها</h2>
          <span className="text-xs text-muted-foreground">{items?.length ?? 0} مورد</span>
        </div>
        {items === null ? (
          <p className="p-6 text-center text-sm text-muted-foreground">در حال بارگذاری…</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">دسته‌بندی ثبت نشده است.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div>
                <p className="font-semibold">
                  {item.name}
                  {!item.isActive ? (
                    <span className="me-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                      غیرفعال
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {item.slug} · {item._count.businesses} کسب‌وکار
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      id: item.id,
                      name: item.name,
                      slug: item.slug,
                      isActive: item.isActive,
                    })
                  }
                  className={secondaryButton}
                >
                  ویرایش
                </button>
                <button type="button" onClick={() => remove(item)} className={dangerButton}>
                  حذف
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function emptyCityForm() {
  return { id: '', name: '', province: '', slug: '', isActive: true };
}

function emptyCategoryForm() {
  return { id: '', name: '', slug: '', isActive: true };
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
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="flex items-baseline justify-between gap-2 text-sm font-semibold">
        <span>
          {label}
          {required ? <span className="text-brand"> *</span> : null}
        </span>
        {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

function ActiveToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-secondary px-3 py-3 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-brand"
      />
      فعال باشد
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
  return (
    <div className="card-surface grid min-h-48 place-items-center p-8 text-sm text-muted-foreground">
      در حال بارگذاری…
    </div>
  );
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
