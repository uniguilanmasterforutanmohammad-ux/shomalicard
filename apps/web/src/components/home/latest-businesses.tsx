import Link from 'next/link';
import { ArrowLeft, MapPin, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonClasses } from '@/components/ui/button';
import { Carousel } from '@/components/ui/carousel';
import { faDecimal, faNumber } from '@/lib/utils';
import type { BusinessCardItem } from '@/lib/types';

/** ردیف جدیدترین کسب‌وکارها به‌صورت اسلایدر تک‌ردیفه. */
export function LatestBusinesses({ items }: { items: BusinessCardItem[] }) {
  if (items.length === 0) return null;

  return (
    <section className="px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto mb-6 flex max-w-6xl flex-wrap items-center justify-between gap-2 sm:mb-8">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">جدیدترین کسب‌وکارها</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            تازه‌ترین کارت‌ها و بیولینک‌هایی که به شمالی‌کارد اضافه شده‌اند.
          </p>
        </div>
        <Link
          href="/directory/business-cards"
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          دیدن همه
        </Link>
      </div>

      <div className="mx-auto max-w-6xl">
        <Carousel
          ariaLabel="جدیدترین کسب‌وکارها"
          slideClassName="w-[82%] sm:w-[46%] md:w-[32%] lg:w-[24.5%]"
          showDots={false}
        >
          {items.map((item) => (
            <BusinessCard key={item.id} item={item} />
          ))}
        </Carousel>
      </div>
    </section>
  );
}

function BusinessCard({ item }: { item: BusinessCardItem }) {
  const boosted = item.boost?.top || item.boost?.ladder;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
        {item.logoUrl ? (
          <img
            src={item.logoUrl}
            alt={`لوگوی ${item.name}`}
            className="size-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div
            aria-hidden
            className="grid size-full place-items-center text-2xl font-bold text-brand"
            style={{
              background:
                'radial-gradient(70% 70% at 50% 40%, oklch(from var(--brand) l c h / 12%), transparent 70%)',
            }}
          >
            {item.name.slice(0, 1)}
          </div>
        )}
        {boosted ? (
          <Badge variant="brand" className="absolute end-3 top-3 rounded-full bg-card px-2 text-xs">
            ویژه
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 p-3 sm:p-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-sm font-medium leading-6">{item.name}</h3>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {item.city ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden />
                {item.city.name}
              </span>
            ) : null}
            {item.category ? <span>{item.category.name}</span> : null}
          </div>
          {item.rating !== null ? (
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="size-3.5 fill-warning text-warning" aria-hidden />
              {faDecimal(item.rating)}
              <span>({faNumber(item.reviewCount)})</span>
            </div>
          ) : null}
        </div>

        <div className="flex items-end justify-between gap-2">
          <span className="line-clamp-1 text-xs text-muted-foreground">
            {item.tagline ?? item.headline ?? 'مشاهده پروفایل'}
          </span>
          <Link
            href={`/b/${item.slug}`}
            aria-label={`مشاهده ${item.name}`}
            className={buttonClasses('outline', 'icon', 'size-10 shrink-0')}
          >
            <ArrowLeft aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
