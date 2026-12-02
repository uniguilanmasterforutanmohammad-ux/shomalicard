'use client';

import { type FormEvent, useState } from 'react';
import { ApiError } from '@/lib/api';
import { linkTypeMeta } from '@/lib/link-types';
import type { BusinessDetail, BusinessInput, DirectoryFilters, SocialLink } from '@/lib/types';
import { SocialLinkPicker } from './social-link-picker';

interface FormState {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  citySlug: string;
  categorySlug: string;
  headline: string;
  about: string;
  phone: string;
  whatsapp: string;
  website: string;
  address: string;
  socialLinks: SocialLink[];
  bioTitle: string;
  bio: string;
  links: SocialLink[];
  profileHeadline: string;
  profileAbout: string;
  galleryEnabled: boolean;
  reviewsEnabled: boolean;
  ratingEnabled: boolean;
}

interface Props {
  initial?: BusinessDetail | null;
  filters: DirectoryFilters | null;
  submitLabel: string;
  onSubmit: (input: BusinessInput) => Promise<void>;
  /** null means every link type is allowed by the current plan. */
  allowedLinkTypes?: string[] | null;
}

const emptyLink = (): SocialLink => ({ label: '', url: '' });

function toFormState(initial?: BusinessDetail | null): FormState {
  return {
    name: initial?.name ?? '',
    slug: initial?.slug ?? '',
    tagline: initial?.tagline ?? '',
    description: initial?.description ?? '',
    citySlug: initial?.city?.slug ?? '',
    categorySlug: initial?.category?.slug ?? '',
    headline: initial?.card?.headline ?? '',
    about: initial?.card?.about ?? '',
    phone: initial?.card?.phone ?? '',
    whatsapp: initial?.card?.whatsapp ?? '',
    website: initial?.card?.website ?? '',
    address: initial?.card?.address ?? '',
    socialLinks: initial?.card?.socialLinks ?? [],
    bioTitle: initial?.bioLink?.title ?? '',
    bio: initial?.bioLink?.bio ?? '',
    links: initial?.bioLink?.links ?? [],
    profileHeadline: initial?.profile?.headline ?? '',
    profileAbout: initial?.profile?.about ?? '',
    galleryEnabled: initial?.profile?.galleryEnabled ?? true,
    reviewsEnabled: initial?.profile?.reviewsEnabled ?? true,
    ratingEnabled: initial?.profile?.ratingEnabled ?? true,
  };
}

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanLinks(links: SocialLink[]): SocialLink[] {
  return links
    .map((link) => {
      const url = link.url.trim();
      const meta = linkTypeMeta(link.type);
      const label = link.label.trim() || meta?.label || url;
      return { ...(link.type ? { type: link.type } : {}), label, url };
    })
    .filter((link) => link.url.length > 0);
}

export function BusinessForm({
  initial,
  filters,
  submitLabel,
  onSubmit,
  allowedLinkTypes = null,
}: Props) {
  const [form, setForm] = useState<FormState>(() => toFormState(initial));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateLink(
    key: 'socialLinks' | 'links',
    index: number,
    field: keyof SocialLink,
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      [key]: current[key].map((link, linkIndex) =>
        linkIndex === index ? { ...link, [field]: value } : link,
      ),
    }));
  }

  function addLink(key: 'socialLinks' | 'links') {
    setForm((current) => ({ ...current, [key]: [...current[key], emptyLink()] }));
  }

  function addSocialLink(link: SocialLink) {
    setForm((current) => ({ ...current, socialLinks: [...current.socialLinks, link] }));
  }

  function removeLink(key: 'socialLinks' | 'links', index: number) {
    setForm((current) => ({
      ...current,
      [key]: current[key].filter((_, linkIndex) => linkIndex !== index),
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const input: BusinessInput = {
      name: form.name.trim(),
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      tagline: nullable(form.tagline),
      description: nullable(form.description),
      citySlug: form.citySlug || null,
      categorySlug: form.categorySlug || null,
      card: {
        headline: nullable(form.headline),
        about: nullable(form.about),
        phone: nullable(form.phone),
        whatsapp: nullable(form.whatsapp),
        website: nullable(form.website),
        address: nullable(form.address),
        socialLinks: cleanLinks(form.socialLinks),
        isActive: true,
      },
      bioLink: {
        title: nullable(form.bioTitle),
        bio: nullable(form.bio),
        links: cleanLinks(form.links),
        isActive: true,
      },
      profile: {
        headline: nullable(form.profileHeadline),
        about: nullable(form.profileAbout),
        galleryEnabled: form.galleryEnabled,
        reviewsEnabled: form.reviewsEnabled,
        ratingEnabled: form.ratingEnabled,
      },
    };

    try {
      await onSubmit(input);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : 'ذخیره اطلاعات ناموفق بود. دوباره تلاش کنید.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="card-surface space-y-4 p-5">
        <SectionTitle title="اطلاعات کسب‌وکار" note="نام و مشخصات اصلی" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="نام کسب‌وکار" required>
            <input
              required
              minLength={2}
              maxLength={120}
              value={form.name}
              onChange={(event) => set('name', event.target.value)}
              className={inputClass}
              placeholder="کافه شمالی"
            />
          </Field>
          <Field label="نشانی صفحه (slug)" hint="خالی بگذارید تا از نام ساخته شود">
            <input
              dir="ltr"
              value={form.slug}
              onChange={(event) => set('slug', event.target.value)}
              className={inputClass}
              placeholder="cafe-shomali"
            />
          </Field>
          <Field label="شهر">
            <select
              value={form.citySlug}
              onChange={(event) => set('citySlug', event.target.value)}
              className={inputClass}
            >
              <option value="">بدون شهر</option>
              {filters?.cities.map((city) => (
                <option key={city.slug} value={city.slug}>
                  {city.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="دسته‌بندی">
            <select
              value={form.categorySlug}
              onChange={(event) => set('categorySlug', event.target.value)}
              className={inputClass}
            >
              <option value="">بدون دسته‌بندی</option>
              {filters?.categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="شعار کوتاه">
          <input
            maxLength={160}
            value={form.tagline}
            onChange={(event) => set('tagline', event.target.value)}
            className={inputClass}
            placeholder="قهوه تازه، فضای دنج"
          />
        </Field>
        <Field label="توضیحات">
          <textarea
            rows={3}
            maxLength={3000}
            value={form.description}
            onChange={(event) => set('description', event.target.value)}
            className={inputClass}
            placeholder="درباره کسب‌وکار شما…"
          />
        </Field>
      </section>

      <section className="card-surface space-y-4 p-5">
        <SectionTitle title="کارت ویزیت" note="راه‌های تماس و معرفی" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="تیتر کارت">
            <input
              maxLength={120}
              value={form.headline}
              onChange={(event) => set('headline', event.target.value)}
              className={inputClass}
              placeholder="کافه تخصصی قهوه"
            />
          </Field>
          <Field label="تلفن">
            <input
              dir="ltr"
              maxLength={30}
              value={form.phone}
              onChange={(event) => set('phone', event.target.value)}
              className={inputClass}
              placeholder="09123456789"
            />
          </Field>
          <Field label="واتساپ">
            <input
              dir="ltr"
              maxLength={30}
              value={form.whatsapp}
              onChange={(event) => set('whatsapp', event.target.value)}
              className={inputClass}
              placeholder="09123456789"
            />
          </Field>
          <Field label="وب‌سایت">
            <input
              dir="ltr"
              maxLength={300}
              value={form.website}
              onChange={(event) => set('website', event.target.value)}
              className={inputClass}
              placeholder="https://example.com"
            />
          </Field>
        </div>
        <Field label="نشانی">
          <input
            maxLength={500}
            value={form.address}
            onChange={(event) => set('address', event.target.value)}
            className={inputClass}
            placeholder="ساری، خیابان…"
          />
        </Field>
        <Field label="درباره کارت">
          <textarea
            rows={3}
            maxLength={2000}
            value={form.about}
            onChange={(event) => set('about', event.target.value)}
            className={inputClass}
          />
        </Field>
        <SocialLinkPicker
          links={form.socialLinks}
          allowedTypes={allowedLinkTypes}
          onChange={(index, field, value) => updateLink('socialLinks', index, field, value)}
          onAdd={addSocialLink}
          onRemove={(index) => removeLink('socialLinks', index)}
        />
      </section>

      <section className="card-surface space-y-4 p-5">
        <SectionTitle title="بیولینک" note="همه لینک‌ها در یک صفحه" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="عنوان بیولینک">
            <input
              maxLength={120}
              value={form.bioTitle}
              onChange={(event) => set('bioTitle', event.target.value)}
              className={inputClass}
              placeholder="لینک‌های کافه شمالی"
            />
          </Field>
          <Field label="معرفی کوتاه">
            <input
              maxLength={1000}
              value={form.bio}
              onChange={(event) => set('bio', event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <LinkEditor
          title="لینک‌های بیولینک"
          links={form.links}
          onChange={(index, field, value) => updateLink('links', index, field, value)}
          onAdd={() => addLink('links')}
          onRemove={(index) => removeLink('links', index)}
        />
      </section>

      <section className="card-surface space-y-4 p-5">
        <SectionTitle title="صفحه اختصاصی" note="نظرات، امتیاز و گالری" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="تیتر صفحه">
            <input
              maxLength={120}
              value={form.profileHeadline}
              onChange={(event) => set('profileHeadline', event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="درباره کسب‌وکار">
          <textarea
            rows={3}
            maxLength={2000}
            value={form.profileAbout}
            onChange={(event) => set('profileAbout', event.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="grid gap-2 sm:grid-cols-3">
          <Toggle
            label="نمایش گالری"
            checked={form.galleryEnabled}
            onChange={(value) => set('galleryEnabled', value)}
          />
          <Toggle
            label="نمایش نظرات"
            checked={form.reviewsEnabled}
            onChange={(value) => set('reviewsEnabled', value)}
          />
          <Toggle
            label="نمایش امتیاز"
            checked={form.ratingEnabled}
            onChange={(value) => set('ratingEnabled', value)}
          />
        </div>
      </section>

      {error ? (
        <div className="rounded-control border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting || form.name.trim().length < 2}
          className="focus-ring rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'در حال ذخیره…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

const inputClass =
  'focus-ring w-full rounded-field border-line-field border-input bg-field shadow-field px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground/70';

function SectionTitle({ title, note }: { title: string; note: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
      <h2 className="text-lg font-bold">{title}</h2>
      <span className="text-xs text-muted-foreground">{note}</span>
    </div>
  );
}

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

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control bg-secondary px-3 py-3 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-brand"
      />
      {label}
    </label>
  );
}

function LinkEditor({
  title,
  links,
  onChange,
  onAdd,
  onRemove,
}: {
  title: string;
  links: SocialLink[];
  onChange: (index: number, field: keyof SocialLink, value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{title}</span>
        <button
          type="button"
          onClick={onAdd}
          className="focus-ring rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition hover:border-brand/40 hover:text-foreground"
        >
          + افزودن
        </button>
      </div>
      {links.length === 0 ? (
        <p className="text-xs text-muted-foreground">هنوز لینکی اضافه نشده است.</p>
      ) : (
        <div className="space-y-2">
          {links.map((link, index) => (
            <div key={index} className="flex flex-col gap-2 sm:flex-row">
              <input
                value={link.label}
                onChange={(event) => onChange(index, 'label', event.target.value)}
                className={inputClass}
                placeholder="عنوان"
              />
              <input
                dir="ltr"
                value={link.url}
                onChange={(event) => onChange(index, 'url', event.target.value)}
                className={inputClass}
                placeholder="https://…"
              />
              <button
                type="button"
                onClick={() => onRemove(index)}
                className="focus-ring shrink-0 rounded-xl border border-border px-3 text-sm text-muted-foreground transition hover:border-destructive/40 hover:text-destructive"
                aria-label="حذف لینک"
              >
                حذف
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
