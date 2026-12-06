'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Copy,
  Globe,
  Mail,
  MessageCircle,
  Phone,
  Star,
} from 'lucide-react';
import { CardToCard } from '@/components/ui/card-to-card';
import { TrackedContactLink } from '@/components/tracked-contact-link';
import { linkHref, linkTypeMeta, SocialIcon } from '@/lib/link-types';
import { cn, faDecimal, faNumber } from '@/lib/utils';
import type { BusinessDetail, SocialLink } from '@/lib/types';

interface Props {
  business: BusinessDetail;
  url: string;
}

function linkTitle(link: SocialLink): string {
  return link.label || linkTypeMeta(link.type)?.label || link.url;
}

export function BioLinkSinglePage({ business, url }: Props) {
  const [copied, setCopied] = useState(false);
  const bioLink = business.bioLink;
  const card = business.card;
  const links = bioLink?.links ?? [];
  const logo = business.media.find((item) => item.url && item.kind === 'LOGO')?.url;
  const showRating = business.profile?.ratingEnabled && business.rating !== null;

  function copy() {
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-background text-foreground">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-0 h-72 bg-[radial-gradient(ellipse_at_top,oklch(0.7_0.15_330/35%),transparent_65%),radial-gradient(ellipse_at_top_left,oklch(0.75_0.13_60/30%),transparent_55%)]"
      />
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'کپی شد' : 'کپی لینک'}
        title={copied ? 'کپی شد' : 'کپی لینک'}
        aria-live="polite"
        className="focus-ring absolute end-4 top-4 z-10 grid size-10 place-items-center rounded-full border border-border bg-card/80 text-muted-foreground shadow-control backdrop-blur transition-colors hover:text-foreground"
      >
        {copied ? (
          <Check className="size-4 text-success" aria-hidden />
        ) : (
          <Copy className="size-4" aria-hidden />
        )}
      </button>
      <main className="relative mx-auto flex max-w-md flex-col items-center px-5 pb-12 pt-10">
        <div className="mt-2 grid size-24 place-items-center overflow-hidden rounded-full border-4 border-background bg-secondary text-3xl font-bold text-brand shadow-overlay">
          {logo ? (
            <img src={logo} alt={`لوگوی ${business.name}`} className="size-full object-cover" />
          ) : (
            business.name.slice(0, 1)
          )}
        </div>

        <h1 className="mt-4 flex items-center gap-1.5 text-center text-2xl font-black">
          {business.name}
          {business.status === 'PUBLISHED' ? (
            <BadgeCheck className="size-5 text-brand" aria-label="تأییدشده" />
          ) : null}
        </h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          {bioLink?.bio ?? business.tagline ?? business.description ?? 'بیولینک کسب‌وکار'}
        </p>
        {business.city || business.category ? (
          <p className="mt-1 text-center text-xs text-muted-foreground">
            {[business.category?.name, business.city?.name].filter(Boolean).join(' · ')}
          </p>
        ) : null}

        {showRating || links.length > 0 ? (
          <dl className="mt-4 flex gap-6 text-center">
            {showRating ? (
              <div>
                <dd className="flex items-center justify-center gap-1 text-lg font-bold">
                  <Star className="size-4 fill-current text-warning" aria-hidden />
                  {faDecimal(business.rating ?? 0)}
                </dd>
                <dt className="text-[11px] text-muted-foreground">امتیاز</dt>
              </div>
            ) : null}
            {business.reviewCount > 0 ? (
              <div>
                <dd className="text-lg font-bold">{faNumber(business.reviewCount)}</dd>
                <dt className="text-[11px] text-muted-foreground">نظر</dt>
              </div>
            ) : null}
            {links.length > 0 ? (
              <div>
                <dd className="text-lg font-bold">{faNumber(links.length)}</dd>
                <dt className="text-[11px] text-muted-foreground">لینک</dt>
              </div>
            ) : null}
          </dl>
        ) : null}

        <ul className="mt-7 w-full space-y-3">
          {links.map((link, index) => {
            const highlight = index === 0;
            return (
              <li key={`${link.type ?? 'custom'}-${link.url}-${index}`}>
                <TrackedContactLink
                  slug={business.slug}
                  href={linkHref(link.type, link.url)}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    'group flex items-center gap-3 rounded-surface border-line p-3 shadow-control transition-transform ease-motion hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ring',
                    highlight
                      ? 'border-transparent bg-primary text-primary-foreground'
                      : 'border-border bg-card',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-11 shrink-0 items-center justify-center rounded-control',
                      highlight ? 'bg-primary-foreground/15' : 'bg-secondary',
                    )}
                  >
                    <SocialIcon type={link.type ?? ''} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{linkTitle(link)}</span>
                    <span
                      className={cn(
                        'block truncate text-xs',
                        highlight ? 'opacity-75' : 'text-muted-foreground',
                      )}
                    >
                      {linkTypeMeta(link.type)?.label ?? 'لینک'}
                    </span>
                  </span>
                </TrackedContactLink>
              </li>
            );
          })}
        </ul>

        {links.length === 0 ? (
          <p className="mt-7 w-full rounded-surface border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            هنوز لینکی برای این بیولینک ثبت نشده است.
          </p>
        ) : null}

        {card?.bankCardInBioLink && card.bankCardNumber ? (
          <div className="mt-6 w-full space-y-2">
            <p className="text-sm font-semibold">کارت به کارت</p>
            <CardToCard
              number={card.bankCardNumber}
              holder={card.bankCardHolder ?? undefined}
              sheba={card.bankSheba ?? undefined}
              bank={card.bankName ?? undefined}
            />
          </div>
        ) : null}

        {card ? (
          <ul className="mt-6 flex flex-wrap justify-center gap-2" aria-label="راه‌های تماس">
            {card.phone ? (
              <li>
                <TrackedContactLink
                  slug={business.slug}
                  href={`tel:${card.phone}`}
                  aria-label={`تماس: ${card.phone}`}
                  className="flex size-11 items-center justify-center rounded-full border-line border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Phone className="size-5" />
                </TrackedContactLink>
              </li>
            ) : null}
            {card.whatsapp ? (
              <li>
                <TrackedContactLink
                  slug={business.slug}
                  href={`https://wa.me/${card.whatsapp.replace(/\D/g, '')}`}
                  aria-label={`واتساپ: ${card.whatsapp}`}
                  className="flex size-11 items-center justify-center rounded-full border-line border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                >
                  <MessageCircle className="size-5" />
                </TrackedContactLink>
              </li>
            ) : null}
            {card.email ? (
              <li>
                <TrackedContactLink
                  slug={business.slug}
                  href={`mailto:${card.email}`}
                  aria-label={`ایمیل: ${card.email}`}
                  className="flex size-11 items-center justify-center rounded-full border-line border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Mail className="size-5" />
                </TrackedContactLink>
              </li>
            ) : null}
            {card.website ? (
              <li>
                <TrackedContactLink
                  slug={business.slug}
                  href={linkHref('website', card.website)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`وب‌سایت: ${card.website}`}
                  className="flex size-11 items-center justify-center rounded-full border-line border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Globe className="size-5" />
                </TrackedContactLink>
              </li>
            ) : null}
          </ul>
        ) : null}

        <Link
          href={`/b/${business.slug}`}
          className="mt-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          مشاهده کارت ویزیت
          <ArrowLeft className="size-4" aria-hidden />
        </Link>

        <p className="mt-8 text-[11px] text-muted-foreground">
          <bdi dir="ltr">{url.replace(/^https?:\/\//, '')}</bdi>
        </p>
      </main>
    </div>
  );
}
