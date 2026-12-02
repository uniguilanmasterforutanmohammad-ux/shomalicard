'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { BusinessDetail, BusinessMedia } from '@/lib/types';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

const KIND_LABELS: Record<BusinessMedia['kind'], string> = {
  LOGO: 'لوگو',
  AVATAR: 'آواتار',
  COVER: 'کاور',
  GALLERY: 'گالری',
};

const UPLOADABLE_KINDS: BusinessMedia['kind'][] = ['LOGO', 'AVATAR', 'COVER', 'GALLERY'];

export function MediaManager({
  business,
  onChange,
}: {
  business: BusinessDetail;
  onChange: (business: BusinessDetail) => void;
}) {
  const [busyKind, setBusyKind] = useState<BusinessMedia['kind'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(kind: BusinessMedia['kind'], file: File) {
    setError(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('فقط تصاویر JPEG، PNG، WebP یا AVIF مجاز هستند.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('حجم تصویر باید حداکثر ۵ مگابایت باشد.');
      return;
    }

    setBusyKind(kind);
    try {
      const presigned = await api.presignMedia(business.id, {
        kind,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      const uploadResponse = await fetch(presigned.uploadUrl, {
        method: presigned.method,
        headers: presigned.headers,
        body: file,
      });
      if (!uploadResponse.ok) {
        throw new Error('UPLOAD_FAILED');
      }
      await api.confirmMedia(business.id, {
        kind,
        objectKey: presigned.objectKey,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      onChange(await api.getBusiness(business.id));
    } catch (uploadError) {
      setError(
        uploadError instanceof ApiError
          ? uploadError.message
          : 'آپلود تصویر ناموفق بود. دوباره تلاش کنید.',
      );
    } finally {
      setBusyKind(null);
    }
  }

  async function remove(mediaId: string) {
    if (!window.confirm('این تصویر حذف شود؟')) return;
    setError(null);
    try {
      await api.deleteMedia(business.id, mediaId);
      onChange(await api.getBusiness(business.id));
    } catch (removeError) {
      setError(removeError instanceof ApiError ? removeError.message : 'حذف تصویر ناموفق بود.');
    }
  }

  return (
    <section className="card-surface space-y-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-lg font-bold">تصاویر کسب‌وکار</h2>
        <span className="text-xs text-muted-foreground">
          JPEG، PNG، WebP یا AVIF — حداکثر ۵ مگابایت
        </span>
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {UPLOADABLE_KINDS.map((kind) => {
          const items = business.media.filter((item) => item.kind === kind);
          return (
            <div key={kind} className="space-y-2 rounded-xl bg-secondary p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{KIND_LABELS[kind]}</span>
                <label className="focus-ring cursor-pointer rounded-full border border-border bg-card px-3 py-1 text-xs transition hover:border-brand/40">
                  {busyKind === kind
                    ? 'در حال آپلود…'
                    : items.length > 0 && kind !== 'GALLERY'
                      ? 'تعویض'
                      : '+ آپلود'}
                  <input
                    type="file"
                    accept={ALLOWED_TYPES.join(',')}
                    className="sr-only"
                    disabled={busyKind !== null}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) void upload(kind, file);
                    }}
                  />
                </label>
              </div>

              {items.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  تصویری ثبت نشده است.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {items.map((item) => (
                    <div key={item.id} className="group relative">
                      {item.url ? (
                        <img
                          src={item.url}
                          alt={KIND_LABELS[item.kind]}
                          className="size-20 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="grid size-20 place-items-center rounded-lg bg-card text-xs text-muted-foreground">
                          بدون آدرس
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        className="focus-ring absolute -start-1 -top-1 grid size-6 place-items-center rounded-full bg-destructive text-xs text-primary-foreground"
                        aria-label="حذف تصویر"
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
