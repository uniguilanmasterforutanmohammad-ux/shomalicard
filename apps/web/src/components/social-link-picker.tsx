'use client';

import { useRef } from 'react';
import { LINK_TYPES, SocialIcon, linkTypeMeta } from '@/lib/link-types';
import type { SocialLink } from '@/lib/types';

interface Props {
  links: SocialLink[];
  /** null means every link type is allowed. */
  allowedTypes: string[] | null;
  /** Verified phone numbers the owner may use for a "phone" link. */
  phoneOptions?: string[];
  onChange: (index: number, field: keyof SocialLink, value: string) => void;
  onAdd: (link: SocialLink) => void;
  onRemove: (index: number) => void;
}

const inputClass =
  'focus-ring w-full rounded-field border-line-field border-input bg-field shadow-field px-4 py-3 text-sm outline-none transition placeholder:text-muted-foreground/60';

export function SocialLinkPicker({
  links,
  allowedTypes,
  phoneOptions = [],
  onChange,
  onAdd,
  onRemove,
}: Props) {
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  function pick(type: string) {
    const meta = linkTypeMeta(type);
    if (!meta) return;

    // Phone links are one-per-number: every click adds another number so the
    // owner can expose all of their verified contact numbers.
    if (type === 'phone') {
      const used = new Set(
        links.filter((link) => link.type === 'phone' && link.url).map((link) => link.url),
      );
      const nextPhone = phoneOptions.find((phone) => !used.has(phone)) ?? '';
      onAdd({ type: 'phone', label: meta.label, url: nextPhone });
      return;
    }

    const index = links.findIndex((link) => link.type === type);
    if (index >= 0) {
      inputs.current[type]?.focus();
      return;
    }
    onAdd({ type: meta.id, label: meta.label, url: '' });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="text-sm font-semibold">افزودن لینک</span>
        <p className="text-xs text-muted-foreground">
          روی لوگوی شبکه اجتماعی بزنید تا نشانی آن را وارد کنید.
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {LINK_TYPES.map((meta) => {
            const selected = links.some((link) => link.type === meta.id);
            const allowed = allowedTypes === null || allowedTypes.includes(meta.id);
            return (
              <button
                key={meta.id}
                type="button"
                onClick={() => pick(meta.id)}
                disabled={!allowed}
                title={allowed ? meta.label : 'این لینک در طرح فعلی شما مجاز نیست'}
                aria-pressed={selected}
                className={[
                  'focus-ring flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-semibold transition',
                  selected
                    ? 'border-brand/40 bg-brand/10 text-brand '
                    : 'border-border text-muted-foreground hover:border-brand/40 hover:text-foreground',
                  allowed ? '' : 'cursor-not-allowed opacity-40 hover:border-border',
                ].join(' ')}
              >
                <SocialIcon type={meta.id} className="size-6" />
                {meta.label}
              </button>
            );
          })}
        </div>
        {allowedTypes !== null ? (
          <p className="text-xs text-muted-foreground">
            لینک‌های غیرفعال در طرح فعلی شما در دسترس نیستند.
          </p>
        ) : null}
      </div>

      {links.length === 0 ? (
        <p className="text-xs text-muted-foreground">هنوز لینکی اضافه نشده است.</p>
      ) : (
        <div className="space-y-2">
          {links.map((link, index) => {
            const meta = linkTypeMeta(link.type);
            return (
              <div
                key={`${link.type ?? 'custom'}-${index}`}
                className="flex flex-col gap-2 rounded-xl border border-border p-2 sm:flex-row sm:items-center"
              >
                <span className="flex shrink-0 items-center gap-2 px-2 text-sm font-semibold sm:w-36">
                  {meta ? (
                    <SocialIcon type={meta.id} className="size-5 text-brand" />
                  ) : (
                    <span className="grid size-5 place-items-center rounded-full bg-secondary text-xs">
                      #
                    </span>
                  )}
                  {meta ? meta.label : 'لینک دلخواه'}
                </span>
                {meta ? null : (
                  <input
                    value={link.label}
                    onChange={(event) => onChange(index, 'label', event.target.value)}
                    className={inputClass}
                    placeholder="عنوان"
                  />
                )}
                {link.type === 'phone' ? (
                  <select
                    dir="ltr"
                    value={link.url}
                    onChange={(event) => onChange(index, 'url', event.target.value)}
                    className={inputClass}
                  >
                    <option value="">انتخاب شماره تأییدشده</option>
                    {phoneOptions
                      .filter(
                        (phone) =>
                          phone === link.url ||
                          !links.some(
                            (other, otherIndex) =>
                              otherIndex !== index && other.type === 'phone' && other.url === phone,
                          ),
                      )
                      .map((phone) => (
                        <option key={phone} value={phone}>
                          {phone}
                        </option>
                      ))}
                  </select>
                ) : (
                  <input
                    ref={(element) => {
                      if (link.type) inputs.current[link.type] = element;
                    }}
                    dir="ltr"
                    value={link.url}
                    onChange={(event) => onChange(index, 'url', event.target.value)}
                    className={inputClass}
                    placeholder={meta?.placeholder ?? 'https://…'}
                  />
                )}
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  className="focus-ring shrink-0 rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground transition hover:border-destructive/40 hover:text-destructive"
                  aria-label="حذف لینک"
                >
                  حذف
                </button>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => onAdd({ label: '', url: '' })}
        className="focus-ring rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition hover:border-brand/40 hover:text-foreground"
      >
        + لینک دلخواه
      </button>
    </div>
  );
}
