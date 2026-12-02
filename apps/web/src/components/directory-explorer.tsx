'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, Globe, MapPin, Phone, Star, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn, faDecimal, faNumber } from '@/lib/utils';
import type { DirectoryEntry } from '@/lib/types';

interface Props {
  entries: DirectoryEntry[];
  variant: 'business-cards' | 'biolinks';
}

export function DirectoryExplorer({ entries, variant }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const detailRef = useRef<HTMLDivElement>(null);
  const selected = entries.find((entry) => entry.id === selectedId) ?? entries[0] ?? null;

  const handleSelect = (id: string) => {
    setSelectedId(id);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  return (
    <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <ul className="space-y-2" aria-label="نتایج">
        {entries.map((entry) => (
          <li key={entry.id}>
            <DirectoryRow
              entry={entry}
              variant={variant}
              selected={entry.id === selected?.id}
              onSelect={() => handleSelect(entry.id)}
            />
          </li>
        ))}
      </ul>

      <div ref={detailRef} className="scroll-mt-24 lg:sticky lg:top-24">
        {selected ? <DirectoryDetail entry={selected} variant={variant} /> : null}
      </div>
    </div>
  );
}

function DirectoryRow({
  entry,
  variant,
  selected,
  onSelect,
}: {
  entry: DirectoryEntry;
  variant: Props['variant'];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`نمایش جزئیات ${entry.title}`}
      className={cn(
        'flex w-full gap-4 rounded-surface border-line border-border bg-card p-4 text-start shadow-surface transition-colors duration-(--motion) ease-motion hover:border-brand/40',
        selected && 'border-brand/50 ring-2 ring-brand/30',
      )}
    >
      <EntryImage entry={entry} variant={variant} size="row" />

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate font-bold">{entry.title}</h3>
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
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {entry.subtitle ?? 'بدون توضیح'}
        </p>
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
  );
}

function DirectoryDetail({ entry, variant }: { entry: DirectoryEntry; variant: Props['variant'] }) {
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

      {entry.description ? (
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

      <Link href={`/b/${entry.slug}`} className={buttonClasses('default', 'md', 'w-full')}>
        مشاهده صفحه کامل
        <ArrowLeft className="size-4" aria-hidden />
      </Link>
    </Card>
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
