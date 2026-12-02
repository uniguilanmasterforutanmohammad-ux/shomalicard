'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { Star } from 'lucide-react';

export function ReviewForm({ slug }: { slug: string }) {
  const session = useSession();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.submitReview(slug, {
        rating,
        comment: comment.trim() || undefined,
        authorName: authorName.trim() || undefined,
      });
      setSuccess(true);
      setComment('');
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : 'ثبت نظر ناموفق بود. دوباره تلاش کنید.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (session.status === 'loading') {
    return (
      <div className="rounded-xl bg-secondary px-4 py-4 text-center text-xs text-muted-foreground">
        در حال بررسی حساب…
      </div>
    );
  }

  if (session.status === 'error') {
    return (
      <div className="rounded-xl bg-secondary px-4 py-4 text-center text-sm">
        <p className="text-muted-foreground">برای ثبت نظر باید وارد حساب شوید.</p>
        <Link
          href="/auth"
          className="focus-ring mt-2 inline-flex rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
        >
          ورود به حساب
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div className="rounded-xl border border-success/40 bg-success/10 px-4 py-4 text-sm text-success">
        نظر شما ثبت شد و پس از تأیید مدیر نمایش داده می‌شود.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-secondary p-4">
      <p className="text-sm font-semibold">نظر خود را ثبت کنید</p>
      <div className="flex items-center gap-1" dir="ltr">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setRating(value)}
            className={`focus-ring rounded-control p-1 transition-colors ${
              value <= rating ? 'text-brand' : 'text-muted-foreground/40'
            }`}
            aria-label={`${value} ستاره`}
          >
            <Star className={value <= rating ? 'size-6 fill-current' : 'size-6'} aria-hidden />
          </button>
        ))}
      </div>
      <input
        value={authorName}
        onChange={(event) => setAuthorName(event.target.value)}
        maxLength={80}
        className="focus-ring w-full rounded-field border-line-field border-input bg-field shadow-field px-3 py-2 text-sm outline-none"
        placeholder="نام نمایشی (اختیاری)"
      />
      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={3}
        maxLength={2000}
        className="focus-ring w-full rounded-field border-line-field border-input bg-field shadow-field px-3 py-2 text-sm outline-none"
        placeholder="تجربه خود را بنویسید…"
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <button
        type="submit"
        disabled={submitting}
        className="focus-ring w-full rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
      >
        {submitting ? 'در حال ارسال…' : 'ارسال نظر'}
      </button>
    </form>
  );
}
