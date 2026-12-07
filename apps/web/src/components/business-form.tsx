'use client';

import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { linkTypeMeta } from '@/lib/link-types';
import { useSession } from '@/lib/use-session';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type {
  BusinessDetail,
  BusinessInput,
  DirectoryFilters,
  SocialLink,
  UserBankCardRecord,
} from '@/lib/types';
import { SocialLinkPicker } from './social-link-picker';
import { BankCardAssets, PhoneAssets, useAccountAssets } from './account-assets';

interface FormState {
  name: string;
  tagline: string;
  description: string;
  citySlug: string;
  categorySlug: string;
  headline: string;
  phones: string[];
  whatsapp: string;
  website: string;
  email: string;
  address: string;
  bioTitle: string;
  bio: string;
  links: SocialLink[];
  profileHeadline: string;
  profileAbout: string;
}

interface Props {
  initial?: BusinessDetail | null;
  filters: DirectoryFilters | null;
  submitLabel: string;
  onSubmit: (input: BusinessInput) => Promise<void>;
  /** null means every link type is allowed by the current plan. */
  allowedLinkTypes?: string[] | null;
  /** Extra actions rendered next to the submit button (e.g. publish). */
  footerActions?: ReactNode;
}

const emptyLink = (): SocialLink => ({ label: '', url: '' });

type ContactLinkType = 'whatsapp' | 'website' | 'email';

function isContactLinkType(type: string | null | undefined): type is ContactLinkType {
  return type === 'whatsapp' || type === 'website' || type === 'email';
}

function toFormState(initial?: BusinessDetail | null): FormState {
  return {
    name: initial?.name ?? '',
    tagline: initial?.tagline ?? '',
    description: initial?.description ?? '',
    citySlug: initial?.city?.slug ?? '',
    categorySlug: initial?.category?.slug ?? '',
    headline: initial?.card?.headline ?? initial?.name ?? '',
    phones: initial?.card?.phones?.length
      ? initial.card.phones
      : initial?.card?.phone
        ? [initial.card.phone]
        : [],
    whatsapp: initial?.card?.whatsapp ?? '',
    website: initial?.card?.website ?? '',
    email: initial?.card?.email ?? '',
    address: initial?.card?.address ?? '',
    bioTitle: initial?.bioLink?.title ?? initial?.name ?? '',
    bio: initial?.bioLink?.bio ?? '',
    links: initial?.bioLink?.links ?? [],
    profileHeadline: initial?.profile?.headline ?? '',
    profileAbout: initial?.profile?.about ?? '',
  };
}

const NEW_DRAFT_KEY = 'shomalicard:business-new-draft:v1';

function readNewDraft(): FormState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(NEW_DRAFT_KEY) ?? window.sessionStorage.getItem(NEW_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FormState> & { phone?: string };
    if (!parsed || typeof parsed.name !== 'string') return null;
    const draft: FormState = {
      ...toFormState(null),
      ...parsed,
      phones: Array.isArray(parsed.phones)
        ? parsed.phones
        : typeof parsed.phone === 'string' && parsed.phone
          ? [parsed.phone]
          : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
    };
    if (!draft.headline.trim()) draft.headline = draft.name;
    if (!draft.bioTitle.trim()) draft.bioTitle = draft.name;
    if (!draft.profileHeadline.trim()) draft.profileHeadline = draft.name;
    if (!draft.bio.trim()) draft.bio = draft.tagline;
    if (!draft.profileAbout.trim()) draft.profileAbout = draft.description;
    if (isFormEmpty(draft)) return null;
    // Move any draft saved by older builds from sessionStorage to localStorage.
    window.localStorage.setItem(NEW_DRAFT_KEY, raw);
    window.sessionStorage.removeItem(NEW_DRAFT_KEY);
    return draft;
  } catch {
    return null;
  }
}

function writeNewDraft(form: FormState) {
  try {
    if (isFormEmpty(form)) {
      window.localStorage.removeItem(NEW_DRAFT_KEY);
      return;
    }
    window.localStorage.setItem(NEW_DRAFT_KEY, JSON.stringify(form));
  } catch {
    // ignore storage errors (private mode, quota)
  }
}

function isFormEmpty(form: FormState): boolean {
  const textFields: (keyof FormState)[] = [
    'name',
    'tagline',
    'description',
    'citySlug',
    'categorySlug',
    'headline',
    'whatsapp',
    'website',
    'email',
    'address',
    'bioTitle',
    'bio',
    'profileHeadline',
    'profileAbout',
  ];
  return (
    textFields.every((key) => String(form[key] ?? '').trim() === '') &&
    form.phones.length === 0 &&
    form.links.length === 0
  );
}

function clearNewDraft() {
  try {
    window.localStorage.removeItem(NEW_DRAFT_KEY);
    window.sessionStorage.removeItem(NEW_DRAFT_KEY);
  } catch {
    // ignore
  }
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
  footerActions,
}: Props) {
  const router = useRouter();
  const session = useSession();
  const userPhone = session.status === 'ready' ? session.user.phone : null;
  const { assets: accountAssets, refresh: refreshAccountAssets } = useAccountAssets();
  const initialCard = initial?.card?.bankCardNumber
    ? {
        cardNumber: initial.card.bankCardNumber,
        bankName: initial.card.bankName,
        holderName: initial.card.bankCardHolder,
        sheba: initial.card.bankSheba,
      }
    : null;
  const [form, setForm] = useState<FormState>(() => toFormState(initial));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showCardInBioLink, setShowCardInBioLink] = useState(
    Boolean(initial?.card?.bankCardInBioLink),
  );
  const [showCardInCard, setShowCardInCard] = useState(
    initial?.card?.bankCardInCard ?? Boolean(initialCard),
  );
  const [dismissedContactLinks, setDismissedContactLinks] = useState<Set<string>>(() => new Set());
  const [selectedCardId, setSelectedCardId] = useState<string | null>(
    initialCard ? 'current' : null,
  );
  const [selectedCard, setSelectedCard] = useState<typeof initialCard>(initialCard);
  const [pendingDraft, setPendingDraft] = useState<FormState | null>(null);
  const [hadDraft, setHadDraft] = useState(false);
  const [draftResolved, setDraftResolved] = useState(false);
  const [walletPromptOpen, setWalletPromptOpen] = useState(false);
  const [walletEnabled, setWalletEnabled] = useState<boolean | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  const phoneOptions = useMemo(() => {
    const options = new Set<string>();
    if (userPhone) options.add(userPhone);
    for (const phone of form.phones) options.add(phone);
    for (const item of accountAssets?.phones ?? []) options.add(item.phone);
    return Array.from(options);
  }, [userPhone, form.phones, accountAssets]);

  useEffect(() => {
    if (form.phones.length > 0 || !userPhone) return;
    setForm((current) =>
      current.phones.length > 0 ? current : { ...current, phones: [userPhone] },
    );
  }, [form.phones, userPhone]);

  const draftLoaded = useRef(false);
  const walletPromptShown = useRef(false);

  useEffect(() => {
    if (initial) return;
    if (!draftLoaded.current) {
      draftLoaded.current = true;
      const draft = readNewDraft();
      if (draft) {
        setHadDraft(true);
        setPendingDraft(draft);
        return;
      }
      setDraftResolved(true);
    }
  }, [initial]);

  useEffect(() => {
    if (initial || !draftResolved) return;
    writeNewDraft(form);
  }, [form, initial, draftResolved]);

  useEffect(() => {
    if (initial) return;
    let cancelled = false;
    api
      .walletOverview()
      .then((data) => {
        if (!cancelled) {
          setWalletEnabled(data.settings.enabled);
          setWalletBalance(data.balanceToman);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWalletEnabled(true);
          setWalletBalance(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initial]);

  useEffect(() => {
    if (
      initial ||
      !draftResolved ||
      !hadDraft ||
      walletEnabled === null ||
      walletEnabled === false ||
      walletBalance === null ||
      walletBalance > 100_000 ||
      walletPromptShown.current
    )
      return;
    walletPromptShown.current = true;
    setWalletPromptOpen(true);
  }, [initial, draftResolved, hadDraft, walletEnabled, walletBalance]);

  function acceptDraft() {
    if (!pendingDraft) return;
    setForm(pendingDraft);
    setPendingDraft(null);
    setDraftResolved(true);
  }

  function dismissDraft() {
    clearNewDraft();
    setPendingDraft(null);
    setDraftResolved(true);
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setName(value: string) {
    setForm((current) => ({
      ...current,
      name: value,
      headline:
        current.headline.trim() === '' || current.headline === current.name
          ? value
          : current.headline,
      bioTitle:
        current.bioTitle.trim() === '' || current.bioTitle === current.name
          ? value
          : current.bioTitle,
      profileHeadline:
        current.profileHeadline.trim() === '' || current.profileHeadline === current.name
          ? value
          : current.profileHeadline,
    }));
  }

  function setTagline(value: string) {
    setForm((current) => ({
      ...current,
      tagline: value,
      bio: current.bio.trim() === '' || current.bio === current.tagline ? value : current.bio,
    }));
  }

  function setDescription(value: string) {
    setForm((current) => ({
      ...current,
      description: value,
      profileAbout:
        current.profileAbout.trim() === '' || current.profileAbout === current.description
          ? value
          : current.profileAbout,
    }));
  }

  function setCardContact(type: ContactLinkType, value: string) {
    if (value.trim() === '') {
      setDismissedContactLinks((current) => {
        const next = new Set(current);
        next.delete(type);
        return next;
      });
    }

    setForm((current) => {
      const links = [...current.links];
      const index = links.findIndex((link) => link.type === type);
      const previous = current[type];

      if (value.trim() === '') {
        if (index >= 0 && links[index].url === previous) links.splice(index, 1);
      } else if (index >= 0) {
        if (links[index].url === previous || links[index].url.trim() === '') {
          links[index] = { ...links[index], url: value };
        }
      } else if (!dismissedContactLinks.has(type)) {
        links.push({ type, label: linkTypeMeta(type)?.label ?? type, url: value });
      }

      return { ...current, [type]: value, links };
    });
  }

  function selectCard(card: UserBankCardRecord | 'current' | null) {
    if (card === 'current') {
      setSelectedCardId('current');
      setSelectedCard(initialCard);
    } else if (card) {
      setSelectedCardId(card.id);
      setSelectedCard({
        cardNumber: card.cardNumber,
        bankName: card.bankName,
        holderName: card.holderName,
        sheba: card.sheba,
      });
    } else {
      setSelectedCardId(null);
      setSelectedCard(null);
    }
  }

  function updateLink(index: number, field: keyof SocialLink, value: string) {
    setForm((current) => ({
      ...current,
      links: current.links.map((link, linkIndex) =>
        linkIndex === index ? { ...link, [field]: value } : link,
      ),
    }));
  }

  function togglePhone(phone: string) {
    setForm((current) => ({
      ...current,
      phones: current.phones.includes(phone)
        ? current.phones.filter((item) => item !== phone)
        : [...current.phones, phone],
    }));
  }

  function addPhone(phone: string) {
    setForm((current) =>
      current.phones.includes(phone) ? current : { ...current, phones: [...current.phones, phone] },
    );
  }

  function addLink(link: SocialLink = emptyLink()) {
    if (isContactLinkType(link.type)) {
      const type = link.type;
      setDismissedContactLinks((current) => {
        const next = new Set(current);
        next.delete(type);
        return next;
      });
    }
    setForm((current) => ({ ...current, links: [...current.links, link] }));
  }

  function removeLink(index: number) {
    const link = form.links[index];
    if (link && isContactLinkType(link.type)) {
      const type = link.type;
      setDismissedContactLinks((current) => new Set(current).add(type));
    }
    setForm((current) => ({
      ...current,
      links: current.links.filter((_, linkIndex) => linkIndex !== index),
    }));
  }

  function addPhoneLink(phone: string) {
    const normalized = phone.trim();
    if (!normalized) return;
    setForm((current) => {
      if (current.links.some((link) => link.type === 'phone' && link.url === normalized)) {
        return current;
      }
      const emptyIndex = current.links.findIndex(
        (link) => link.type === 'phone' && link.url.trim() === '',
      );
      if (emptyIndex >= 0) {
        const links = [...current.links];
        links[emptyIndex] = { ...links[emptyIndex], url: normalized };
        return { ...current, links };
      }
      return {
        ...current,
        links: [...current.links, { type: 'phone', label: 'تلفن', url: normalized }],
      };
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const name = form.name.trim();
    const input: BusinessInput = {
      name,
      tagline: nullable(form.tagline),
      description: nullable(form.description),
      citySlug: form.citySlug,
      categorySlug: form.categorySlug,
      card: {
        headline: nullable(form.headline) ?? name,
        about: null,
        phone: form.phones[0] ?? userPhone ?? null,
        phones: form.phones.length > 0 ? form.phones : userPhone ? [userPhone] : [],
        whatsapp: nullable(form.whatsapp),
        website: nullable(form.website),
        email: nullable(form.email),
        address: nullable(form.address),
        bankName: selectedCard?.bankName ?? null,
        bankCardNumber: selectedCard?.cardNumber ?? null,
        bankCardHolder: selectedCard?.holderName ?? null,
        bankSheba: selectedCard?.sheba ?? null,
        bankCardInBioLink: selectedCard ? showCardInBioLink : false,
        bankCardInCard: selectedCard ? showCardInCard : false,
        isActive: true,
      },
      bioLink: {
        title: nullable(form.bioTitle) ?? name,
        bio: nullable(form.bio),
        links: cleanLinks(form.links),
        isActive: true,
      },
      profile: {
        headline: nullable(form.profileHeadline),
        about: nullable(form.profileAbout),
        galleryEnabled: true,
        reviewsEnabled: true,
        ratingEnabled: true,
      },
    };

    try {
      await onSubmit(input);
      if (!initial) clearNewDraft();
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
      <Dialog
        open={pendingDraft !== null}
        onOpenChange={() => undefined}
        role="alertdialog"
        title="بازیابی پیش‌نویس قبلی"
        description="اطلاعاتی از این فرم در مرورگر شما ذخیره شده است. آیا می‌خواهید این مقادیر در فرم جای‌گذاری شوند؟"
        footer={
          <>
            <Button type="button" onClick={acceptDraft}>
              بله، جای‌گذاری کن
            </Button>
            <Button type="button" variant="outline" onClick={dismissDraft}>
              خیر، از نو شروع کن
            </Button>
          </>
        }
      />

      <Dialog
        open={walletPromptOpen}
        onOpenChange={setWalletPromptOpen}
        title="شارژ کیف پول"
        description="برای پرداخت آسان‌تر، قبل از شروع در صورت تمایل کیف پول خود را شارژ کنید."
        footer={
          <>
            <Button
              type="button"
              onClick={() => {
                setWalletPromptOpen(false);
                router.push('/dashboard/wallet');
              }}
            >
              شارژ کیف پول
            </Button>
            <Button type="button" variant="outline" onClick={() => setWalletPromptOpen(false)}>
              ادامه بدون شارژ
            </Button>
          </>
        }
      />

      <section className="card-surface space-y-4 p-5">
        <SectionTitle title="اطلاعات کسب‌وکار" note="نام و مشخصات اصلی" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="نام کسب‌وکار" required>
            <input
              required
              minLength={2}
              maxLength={120}
              value={form.name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
              placeholder="کافه شمالی"
            />
          </Field>
          <Field label="شهر" required>
            <select
              required
              value={form.citySlug}
              onChange={(event) => set('citySlug', event.target.value)}
              className={inputClass}
            >
              <option value="">انتخاب شهر</option>
              {filters?.cities.map((city) => (
                <option key={city.slug} value={city.slug}>
                  {city.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="دسته‌بندی" required>
            <select
              required
              value={form.categorySlug}
              onChange={(event) => set('categorySlug', event.target.value)}
              className={inputClass}
            >
              <option value="">انتخاب دسته‌بندی</option>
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
            onChange={(event) => setTagline(event.target.value)}
            className={inputClass}
            placeholder="قهوه تازه، فضای دنج"
          />
        </Field>
        <Field label="توضیحات">
          <textarea
            rows={3}
            maxLength={3000}
            value={form.description}
            onChange={(event) => setDescription(event.target.value)}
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
          <Field label="تلفن" hint="می‌توانید چند شماره تأییدشده را همزمان نمایش دهید">
            {phoneOptions.length > 0 ? (
              <div className="space-y-1 rounded-field border-line-field border-input bg-field p-2 shadow-field">
                {phoneOptions.map((option) => (
                  <label
                    key={option}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-control px-1 py-1 text-sm"
                  >
                    <span dir="ltr">{option}</span>
                    <input
                      type="checkbox"
                      checked={form.phones.includes(option)}
                      onChange={() => togglePhone(option)}
                      className="size-4 accent-brand"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <input
                dir="ltr"
                readOnly
                value={userPhone ?? ''}
                className={cn(inputClass, 'cursor-not-allowed bg-secondary')}
                placeholder="شماره ورود شما"
              />
            )}
          </Field>
          <Field label="واتساپ">
            <input
              dir="ltr"
              maxLength={30}
              value={form.whatsapp}
              onChange={(event) => setCardContact('whatsapp', event.target.value)}
              className={inputClass}
              placeholder="09123456789"
            />
          </Field>
          <Field label="وب‌سایت">
            <input
              dir="ltr"
              maxLength={300}
              value={form.website}
              onChange={(event) => setCardContact('website', event.target.value)}
              className={inputClass}
              placeholder="https://example.com"
            />
          </Field>
          <Field label="ایمیل">
            <input
              dir="ltr"
              type="email"
              maxLength={200}
              value={form.email}
              onChange={(event) => setCardContact('email', event.target.value)}
              className={inputClass}
              placeholder="hello@example.com"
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
        <PhoneAssets
          primaryPhone={userPhone}
          selectedPhones={form.phones}
          onSelect={togglePhone}
          onVerified={(verifiedPhone) => {
            refreshAccountAssets();
            if (verifiedPhone) {
              addPhone(verifiedPhone);
              addPhoneLink(verifiedPhone);
            }
          }}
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
        <SocialLinkPicker
          links={form.links}
          allowedTypes={allowedLinkTypes}
          phoneOptions={phoneOptions}
          onChange={updateLink}
          onAdd={addLink}
          onRemove={removeLink}
        />
        <BankCardAssets
          selectable
          selectedId={selectedCardId}
          onSelect={selectCard}
          currentCard={initialCard}
          onVerified={refreshAccountAssets}
        />
        {selectedCard ? (
          <div className="grid gap-2 rounded-control border border-border p-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showCardInBioLink}
                onChange={(event) => setShowCardInBioLink(event.target.checked)}
                className="size-4 accent-brand"
              />
              نمایش در بیولینک
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showCardInCard}
                onChange={(event) => setShowCardInCard(event.target.checked)}
                className="size-4 accent-brand"
              />
              نمایش در کارت ویزیت
            </label>
          </div>
        ) : null}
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
      </section>

      {error ? (
        <div className="rounded-control border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {footerActions}
        <button
          type="submit"
          disabled={
            submitting || form.name.trim().length < 2 || !form.citySlug || !form.categorySlug
          }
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
