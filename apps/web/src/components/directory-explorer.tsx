'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUp,
  Bookmark,
  Globe,
  Heart,
  MapPin,
  Phone,
  Star,
  Trophy,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { Badge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { cn, faDecimal, faNumber } from '@/lib/utils';
import type { DirectoryEntry, InteractionStatus } from '@/lib/types';

interface Props {
  entries: DirectoryEntry[];
  variant: 'business-cards' | 'biolinks';
}

const DESKTOP_QUERY = '(min-width: 768px)';

function DirectoryActions({ entry }: { entry: DirectoryEntry }) {
  const showCard = entry.hasCard !== false;
  const showBio = entry.hasBioLink !== false;

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {showCard ? (
        <Link
          href={`/card/${entry.slug}`}
          className="focus-ring rounded-full border border-border px-4 py-2 text-sm font-semibold transition-colors hover:bg-accent"
        >
          کارت ویزیت
        </Link>
      ) : null}
      {showBio ? (
        <Link
          href={`/bio/${entry.slug}`}
          className="focus-ring rounded-full border border-border px-4 py-2 text-sm font-semibold transition-colors hover:bg-accent"
        >
          بیولینک
        </Link>
      ) : null}
      <Link href={`/b/${entry.slug}`} className={buttonClasses('default', 'md')}>
        مشاهده صفحه کامل
        <ArrowLeft className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

export function DirectoryExplorer({ entries, variant }: Props) {
  const router = useRouter();
  const session = useSession();
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [active, setActive] = useState<DirectoryEntry | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [interactions, setInteractions] = useState<Record<string, InteractionStatus>>({});
  const [counts, setCounts] = useState<Record<string, { likeCount: number; saveCount: number }>>(
    () =>
      Object.fromEntries(
        entries.map((entry) => [
          entry.id,
          { likeCount: entry.likeCount, saveCount: entry.saveCount },
        ]),
      ),
  );
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const sync = () => {
      setIsDesktop(media.matches);
      if (media.matches) setActive(null);
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (session.status !== 'ready' || entries.length === 0) return;
    let cancelled = false;
    api
      .myInteractions(entries.map((entry) => entry.id))
      .then((result) => {
        if (!cancelled) setInteractions(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session.status, entries]);

  const selected = entries.find((entry) => entry.id === selectedId) ?? entries[0] ?? null;

  const handleSelect = (entry: DirectoryEntry) => {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      setSelectedId(entry.id);
    } else {
      setActive(entry);
    }
  };

  async function toggle(kind: 'like' | 'save', entry: DirectoryEntry) {
    if (session.status !== 'ready') {
      router.push('/auth');
      return;
    }
    const key = `${entry.id}:${kind}`;
    setBusy(key);
    try {
      if (kind === 'like') {
        const result = await api.toggleLike(entry.id);
        setInteractions((prev) => ({
          ...prev,
          [entry.id]: { liked: result.liked, saved: prev[entry.id]?.saved ?? false },
        }));
        setCounts((prev) => ({
          ...prev,
          [entry.id]: {
            likeCount: result.likeCount,
            saveCount: prev[entry.id]?.saveCount ?? entry.saveCount,
          },
        }));
      } else {
        const result = await api.toggleSave(entry.id);
        setInteractions((prev) => ({
          ...prev,
          [entry.id]: { liked: prev[entry.id]?.liked ?? false, saved: result.saved },
        }));
        setCounts((prev) => ({
          ...prev,
          [entry.id]: {
            likeCount: prev[entry.id]?.likeCount ?? entry.likeCount,
            saveCount: result.saveCount,
          },
        }));
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) router.push('/auth');
    } finally {
      setBusy(null);
    }
  }

  const interactionProps = (entry: DirectoryEntry) => ({
    status: interactions[entry.id],
    counts: counts[entry.id],
    busy,
    onLike: () => toggle('like', entry),
    onSave: () => toggle('save', entry),
  });

  return (
    <>
      <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ul className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-1" aria-label="نتایج">
          {entries.map((entry) => (
            <li key={entry.id}>
              <DirectoryRow
                entry={entry}
                variant={variant}
                selected={isDesktop && entry.id === selected?.id}
                onSelect={() => handleSelect(entry)}
                {...interactionProps(entry)}
              />
            </li>
          ))}
        </ul>

        <div className="hidden md:sticky md:top-32 md:block">
          {selected ? (
            <DirectoryDetail entry={selected} variant={variant} {...interactionProps(selected)} />
          ) : null}
        </div>
      </div>

      <DirectoryDialog
        entry={active}
        variant={variant}
        onClose={() => setActive(null)}
        interaction={active ? interactionProps(active) : null}
      />
    </>
  );
}

interface InteractionProps {
  status?: InteractionStatus;
  counts?: { likeCount: number; saveCount: number };
  busy: string | null;
  onLike: () => void;
  onSave: () => void;
}

function DirectoryRow({
  entry,
  variant,
  selected,
  onSelect,
  status,
  counts,
  busy,
  onLike,
  onSave,
}: InteractionProps & {
  entry: DirectoryEntry;
  variant: Props['variant'];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <div
      className={cn(
        'flex h-full w-full gap-3 rounded-surface border-line border-border bg-card p-4 shadow-surface transition-colors duration-(--motion) ease-motion hover:border-brand/40',
        selected && 'border-brand/50 ring-2 ring-brand/30',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-haspopup="dialog"
        aria-pressed={selected}
        aria-label={`نمایش جزئیات ${entry.title}`}
        className="flex min-w-0 flex-1 gap-4 rounded-control text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <EntryImage entry={entry} variant={variant} size="row" />

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <span className="truncate font-bold">{entry.title}</span>
            <div className="flex shrink-0 items-center gap-1">
              <BoostBadges boost={entry.boost} />
              {entry.rating !== null ? (
                <Badge variant="warning" className="gap-1 rounded-full bg-warning/10 px-2 py-0.5">
                  <Star className="size-3 fill-current" aria-hidden />
                  {faDecimal(entry.rating)}
                  <span className="text-muted-foreground">({faNumber(entry.reviewCount)})</span>
                </Badge>
              ) : null}
            </div>
          </div>
          <span className="line-clamp-2 block text-sm text-muted-foreground">
            {entry.subtitle ?? 'بدون توضیح'}
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
            {entry.city ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden />
                {entry.city.name}
              </span>
            ) : null}
            {entry.category ? <span>{entry.category.name}</span> : null}
            {entry.phone ? (
              <span dir="ltr" className="inline-flex items-center gap-1">
                <Phone className="size-3.5" aria-hidden />
                {entry.phone}
              </span>
            ) : null}
          </div>
        </div>
      </button>
      <LikeSaveButtons
        entry={entry}
        status={status}
        counts={counts}
        busy={busy}
        onLike={onLike}
        onSave={onSave}
        compact
      />
    </div>
  );
}

function LikeSaveButtons({
  entry,
  status,
  counts,
  busy,
  onLike,
  onSave,
  compact = false,
}: InteractionProps & { entry: DirectoryEntry; compact?: boolean }) {
  const likeCount = counts?.likeCount ?? entry.likeCount;
  const saveCount = counts?.saveCount ?? entry.saveCount;

  return (
    <div className={cn('flex gap-1.5', compact ? 'shrink-0 flex-col' : 'flex-wrap')}>
      <button
        type="button"
        onClick={onLike}
        disabled={busy === `${entry.id}:like`}
        aria-pressed={Boolean(status?.liked)}
        aria-label={status?.liked ? 'برداشتن لایک' : 'لایک کردن'}
        className={cn(
          'focus-ring inline-flex min-h-9 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition-colors disabled:opacity-60',
          status?.liked
            ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
            : 'border-border text-muted-foreground hover:border-rose-300 hover:text-rose-600',
        )}
      >
        <Heart className={cn('size-4', status?.liked && 'fill-current')} aria-hidden />
        {faNumber(likeCount)}
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={busy === `${entry.id}:save`}
        aria-pressed={Boolean(status?.saved)}
        aria-label={status?.saved ? 'حذف از ذخیره‌ها' : 'ذخیره کردن'}
        className={cn(
          'focus-ring inline-flex min-h-9 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition-colors disabled:opacity-60',
          status?.saved
            ? 'border-brand/40 bg-brand/10 text-brand'
            : 'border-border text-muted-foreground hover:border-brand/40 hover:text-brand',
        )}
      >
        <Bookmark className={cn('size-4', status?.saved && 'fill-current')} aria-hidden />
        {faNumber(saveCount)}
      </button>
    </div>
  );
}

function DirectoryDetail({
  entry,
  variant,
  status,
  counts,
  busy,
  onLike,
  onSave,
}: InteractionProps & { entry: DirectoryEntry; variant: Props['variant'] }) {
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-4">
        <EntryImage entry={entry} variant={variant} size="detail" />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold">{entry.title}</h2>
            <BoostBadges boost={entry.boost} />
          </div>
          {entry.subtitle ? (
            <p className="text-sm text-muted-foreground">{entry.subtitle}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            {entry.city ? (
              <Badge className="gap-1 rounded-full bg-secondary px-2 py-1">
                <MapPin className="size-3.5" aria-hidden />
                {entry.city.name}
              </Badge>
            ) : null}
            {entry.category ? (
              <Badge className="rounded-full bg-secondary px-2 py-1">{entry.category.name}</Badge>
            ) : null}
            {entry.rating !== null ? (
              <Badge variant="warning" className="gap-1 rounded-full bg-warning/10 px-2 py-1">
                <Star className="size-3.5 fill-current" aria-hidden />
                {faDecimal(entry.rating)}
                <span className="text-muted-foreground">({faNumber(entry.reviewCount)})</span>
              </Badge>
            ) : null}
          </div>
        </div>
      </div>

      <LikeSaveButtons
        entry={entry}
        status={status}
        counts={counts}
        busy={busy}
        onLike={onLike}
        onSave={onSave}
      />

      {entry.description && entry.description !== entry.subtitle ? (
        <div className="space-y-1 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">درباره</h3>
          <p className="text-sm leading-7 text-muted-foreground">{entry.description}</p>
        </div>
      ) : null}

      {entry.phone || entry.website ? (
        <div className="space-y-2 border-t border-border pt-4 text-sm">
          {entry.phone ? (
            <a
              href={`tel:${entry.phone}`}
              onClick={() =>
                void api.recordView(entry.slug, 'CONTACT_CLICK').catch(() => undefined)
              }
              className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
            >
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Phone className="size-4" aria-hidden />
                تلفن
              </span>
              <span dir="ltr" className="font-semibold">
                {entry.phone}
              </span>
            </a>
          ) : null}
          {entry.website ? (
            <a
              href={entry.website}
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                void api.recordView(entry.slug, 'CONTACT_CLICK').catch(() => undefined)
              }
              className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
            >
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Globe className="size-4" aria-hidden />
                وب‌سایت
              </span>
              <span dir="ltr" className="max-w-[60%] truncate font-semibold">
                {entry.website}
              </span>
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-border pt-4">
        <DirectoryActions entry={entry} />
      </div>
    </Card>
  );
}

function DirectoryDialog({
  entry,
  variant,
  onClose,
  interaction,
}: {
  entry: DirectoryEntry | null;
  variant: Props['variant'];
  onClose: () => void;
  interaction: InteractionProps | null;
}) {
  return (
    <Dialog
      open={Boolean(entry)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={entry?.title}
      description={entry?.subtitle ?? undefined}
      footer={entry ? <DirectoryActions entry={entry} /> : undefined}
    >
      {entry && interaction ? (
        <DirectoryDialogBody entry={entry} variant={variant} interaction={interaction} />
      ) : null}
    </Dialog>
  );
}

function DirectoryDialogBody({
  entry,
  variant,
  interaction,
}: {
  entry: DirectoryEntry;
  variant: Props['variant'];
  interaction: InteractionProps;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <EntryImage entry={entry} variant={variant} size="detail" />
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <BoostBadges boost={entry.boost} />
          {entry.city ? (
            <Badge className="gap-1 rounded-full bg-secondary px-2 py-1">
              <MapPin className="size-3.5" aria-hidden />
              {entry.city.name}
            </Badge>
          ) : null}
          {entry.category ? (
            <Badge className="rounded-full bg-secondary px-2 py-1">{entry.category.name}</Badge>
          ) : null}
          {entry.rating !== null ? (
            <Badge variant="warning" className="gap-1 rounded-full bg-warning/10 px-2 py-1">
              <Star className="size-3.5 fill-current" aria-hidden />
              {faDecimal(entry.rating)}
              <span className="text-muted-foreground">({faNumber(entry.reviewCount)})</span>
            </Badge>
          ) : null}
        </div>
      </div>

      <LikeSaveButtons entry={entry} {...interaction} />

      {entry.description && entry.description !== entry.subtitle ? (
        <div className="space-y-1 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">درباره</h3>
          <p className="text-sm leading-7 text-muted-foreground">{entry.description}</p>
        </div>
      ) : null}

      {entry.phone || entry.website ? (
        <div className="space-y-2 border-t border-border pt-4 text-sm">
          {entry.phone ? (
            <a
              href={`tel:${entry.phone}`}
              className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
            >
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Phone className="size-4" aria-hidden />
                تلفن
              </span>
              <span dir="ltr" className="font-semibold">
                {entry.phone}
              </span>
            </a>
          ) : null}
          {entry.website ? (
            <a
              href={entry.website}
              target="_blank"
              rel="noreferrer"
              className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
            >
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Globe className="size-4" aria-hidden />
                وب‌سایت
              </span>
              <span dir="ltr" className="max-w-[60%] truncate font-semibold">
                {entry.website}
              </span>
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function BoostBadges({ boost }: { boost?: { ladder: boolean; top: boolean } }) {
  if (!boost?.ladder && !boost?.top) return null;

  return (
    <span className="flex items-center gap-1">
      {boost.top ? (
        <span className="group relative inline-flex">
          <span
            aria-label="صدر جایگاه فعال است"
            className="grid size-6 place-items-center rounded-full bg-warning/10 text-warning"
          >
            <Trophy className="size-3.5" aria-hidden />
          </span>
          <span
            role="tooltip"
            className="pointer-events-none absolute bottom-full end-0 z-10 mb-1 hidden w-max max-w-56 rounded-control border border-border bg-popover px-2 py-1 text-xs leading-5 text-popover-foreground shadow-overlay group-hover:block"
          >
            صدر جایگاه: نمایش در بالای نتایج فیلترشده شهر و دسته‌بندی
          </span>
        </span>
      ) : null}
      {boost.ladder ? (
        <span className="group relative inline-flex">
          <span
            aria-label="نردبان فعال است"
            className="grid size-6 place-items-center rounded-full bg-brand/10 text-brand"
          >
            <ArrowUp className="size-3.5" aria-hidden />
          </span>
          <span
            role="tooltip"
            className="pointer-events-none absolute bottom-full end-0 z-10 mb-1 hidden w-max max-w-56 rounded-control border border-border bg-popover px-2 py-1 text-xs leading-5 text-popover-foreground shadow-overlay group-hover:block"
          >
            نردبان: نمایش در بالای فهرست جدیدترین‌ها
          </span>
        </span>
      ) : null}
    </span>
  );
}

function EntryImage({
  entry,
  variant,
  size,
}: {
  entry: DirectoryEntry;
  variant: Props['variant'];
  size: 'row' | 'detail';
}) {
  const round = variant === 'biolinks';
  const box =
    size === 'detail'
      ? round
        ? 'size-20 rounded-full text-2xl'
        : 'size-20 rounded-surface text-2xl'
      : round
        ? 'size-14 rounded-full text-lg'
        : 'size-16 rounded-surface text-xl';

  return (
    <div
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden bg-secondary font-bold text-brand',
        box,
      )}
    >
      {entry.imageUrl ? (
        <img
          src={entry.imageUrl}
          alt={`لوگوی ${entry.title}`}
          className="size-full object-cover"
          loading="lazy"
          decoding="async"
        />
      ) : (
        entry.title.slice(0, 1)
      )}
    </div>
  );
}
