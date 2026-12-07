import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Globe, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Card } from '@/components/ui/card';
import { CardToCard } from '@/components/ui/card-to-card';
import { ShareCard } from '@/components/share-card';
import { TrackedContactLink } from '@/components/tracked-contact-link';
import { getPublicBusiness } from '@/lib/server-api';
import { SocialIcon, linkHref, linkTypeMeta } from '@/lib/link-types';
import { SITE_NAME, SITE_URL } from '@/lib/seo';
import QRCode from 'qrcode';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const business = await getPublicBusiness(slug);
  if (!business || !business.card?.isActive) return { title: 'کارت ویزیت پیدا نشد' };

  const title = business.card.headline ?? business.name;
  const description =
    business.card.about ?? business.tagline ?? `کارت ویزیت ${business.name} در ${SITE_NAME}`;
  const path = `/card/${business.slug}`;
  const image = business.media.find((item) => item.url && item.kind === 'LOGO')?.url;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'profile',
      locale: 'fa_IR',
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      ...(image ? { images: [{ url: image, alt: business.name }] } : {}),
    },
    robots: { index: true, follow: true },
  };
}

export default async function BusinessCardPage({ params }: PageProps) {
  const { slug } = await params;
  const business = await getPublicBusiness(slug);
  if (!business || !business.card?.isActive) notFound();

  const card = business.card;
  const cardPhones = card.phones?.length ? card.phones : card.phone ? [card.phone] : [];
  const logo = business.media.find((item) => item.url && item.kind === 'LOGO')?.url;
  const cardUrl = `${SITE_URL.replace(/\/$/, '')}/card/${business.slug}`;
  const qrDataUrl = await QRCode.toDataURL(cardUrl, {
    width: 288,
    margin: 1,
    color: { dark: '#111827', light: '#ffffff' },
  });

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <Card className="overflow-hidden">
          <div className="relative bg-[radial-gradient(ellipse_at_top,oklch(0.7_0.15_330/30%),transparent_65%)] px-6 pb-6 pt-8">
            <div className="flex items-center gap-4">
              <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-surface border-4 border-card bg-secondary text-2xl font-bold text-brand">
                {logo ? (
                  <img
                    src={logo}
                    alt={`لوگوی ${business.name}`}
                    className="size-full object-cover"
                  />
                ) : (
                  business.name.slice(0, 1)
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-extrabold">{business.name}</h1>
                <p className="text-sm text-muted-foreground">
                  {card.headline ?? business.tagline ?? 'کارت ویزیت دیجیتال'}
                </p>
                {business.city || business.category ? (
                  <p className="text-xs text-muted-foreground">
                    {[business.category?.name, business.city?.name].filter(Boolean).join(' · ')}
                  </p>
                ) : null}
              </div>
            </div>
            {card.about ? (
              <p className="mt-4 text-sm leading-7 text-muted-foreground">{card.about}</p>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-border p-6 text-sm">
            {cardPhones.map((phone) => (
              <TrackedContactLink
                key={phone}
                slug={business.slug}
                href={`tel:${phone}`}
                className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
              >
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <Phone className="size-4" aria-hidden />
                  تلفن
                </span>
                <span dir="ltr" className="font-semibold">
                  {phone}
                </span>
              </TrackedContactLink>
            ))}
            {card.whatsapp ? (
              <TrackedContactLink
                slug={business.slug}
                href={`https://wa.me/${card.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
              >
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <MessageCircle className="size-4" aria-hidden />
                  واتساپ
                </span>
                <span dir="ltr" className="font-semibold">
                  {card.whatsapp}
                </span>
              </TrackedContactLink>
            ) : null}
            {card.email ? (
              <TrackedContactLink
                slug={business.slug}
                href={`mailto:${card.email}`}
                className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
              >
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <Mail className="size-4" aria-hidden />
                  ایمیل
                </span>
                <span dir="ltr" className="font-semibold">
                  {card.email}
                </span>
              </TrackedContactLink>
            ) : null}
            {card.website ? (
              <TrackedContactLink
                slug={business.slug}
                href={linkHref('website', card.website)}
                target="_blank"
                rel="noreferrer"
                className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
              >
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <Globe className="size-4" aria-hidden />
                  وب‌سایت
                </span>
                <span dir="ltr" className="max-w-[60%] truncate font-semibold">
                  {card.website}
                </span>
              </TrackedContactLink>
            ) : null}
            {card.address ? (
              <div className="rounded-control bg-secondary px-4 py-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden />
                  نشانی
                </p>
                <p className="mt-1 leading-6">{card.address}</p>
              </div>
            ) : null}
          </div>

          {card.socialLinks.length > 0 ? (
            <div className="flex flex-wrap gap-2 border-t border-border p-6 pt-4">
              {card.socialLinks.map((link) => (
                <TrackedContactLink
                  slug={business.slug}
                  key={`${link.label}-${link.url}`}
                  href={linkHref(link.type, link.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-ring flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs transition-colors hover:border-brand/40 hover:text-brand"
                >
                  <SocialIcon type={link.type ?? ''} className="size-3.5" />
                  {link.label || linkTypeMeta(link.type)?.label}
                </TrackedContactLink>
              ))}
            </div>
          ) : null}

          {card.bankCardInCard && card.bankCardNumber ? (
            <div className="border-t border-border p-6">
              <h2 className="mb-3 text-sm font-bold">کارت به کارت</h2>
              <CardToCard
                number={card.bankCardNumber}
                holder={card.bankCardHolder ?? undefined}
                sheba={card.bankSheba ?? undefined}
                bank={card.bankName ?? undefined}
              />
            </div>
          ) : null}

          <ShareCard url={cardUrl} qrDataUrl={qrDataUrl} />

          <div className="flex flex-wrap justify-end gap-2 border-t border-border p-6">
            {business.bioLink?.isActive ? (
              <Link
                href={`/bio/${business.slug}`}
                className="focus-ring rounded-full border border-border px-4 py-2 text-sm font-semibold transition-colors hover:bg-accent"
              >
                بیولینک
              </Link>
            ) : null}
            <Link
              href={`/b/${business.slug}`}
              className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              مشاهده صفحه کامل
              <ArrowLeft className="size-4" aria-hidden />
            </Link>
          </div>
        </Card>
        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          <bdi dir="ltr">{`${SITE_URL.replace(/^https?:\/\//, '')}/card/${business.slug}`}</bdi>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
