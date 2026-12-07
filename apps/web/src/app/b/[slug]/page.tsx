import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink, Globe, Lock, Mail, MapPin, MessageCircle, Phone, Star } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { JsonLd } from '@/components/seo/json-ld';
import { ReviewForm } from '@/components/review-form';
import { TrackedContactLink } from '@/components/tracked-contact-link';
import { ViewTracker } from '@/components/view-tracker';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { CardToCard } from '@/components/ui/card-to-card';
import { getPublicBusiness } from '@/lib/server-api';
import { SocialIcon, linkHref, linkTypeMeta } from '@/lib/link-types';
import { breadcrumbJsonLd, localBusinessJsonLd, SITE_NAME } from '@/lib/seo';
import { faDecimal, faNumber } from '@/lib/utils';
import type { BusinessDetail, BusinessMedia } from '@/lib/types';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const business = await getPublicBusiness(slug);

  if (!business) return { title: 'کسب‌وکار پیدا نشد' };

  const path = `/b/${encodeURIComponent(business.slug)}`;
  const description =
    business.tagline ??
    business.description ??
    `صفحه ${business.name} در ${SITE_NAME}؛ معرفی، راه‌های تماس، نظرات و امتیاز.`;
  const image = business.media.find((item) => item.url && item.kind === 'LOGO')?.url;

  return {
    title: business.name,
    description,
    alternates: { canonical: path },
    keywords: [
      business.name,
      business.category?.name,
      business.city?.name,
      'کارت ویزیت',
      'بیولینک',
    ].filter((value): value is string => Boolean(value)),
    openGraph: {
      type: 'website',
      locale: 'fa_IR',
      siteName: SITE_NAME,
      title: business.name,
      description,
      url: path,
      ...(image ? { images: [{ url: image, alt: business.name }] } : {}),
    },
    twitter: {
      card: 'summary',
      title: business.name,
      description,
      ...(image ? { images: [image] } : {}),
    },
    robots: { index: true, follow: true },
  };
}

export default async function PublicBusinessPage({ params }: PageProps) {
  const { slug } = await params;
  const business = await getPublicBusiness(slug);

  if (!business) notFound();

  const logo = firstMedia(business, ['LOGO', 'AVATAR']);
  const cover = firstMedia(business, ['COVER']);
  const gallery = business.media.filter(
    (item) => item.url && (item.kind === 'GALLERY' || item.kind === 'COVER'),
  );

  return (
    <>
      <JsonLd
        data={[
          localBusinessJsonLd(business),
          breadcrumbJsonLd([
            { name: SITE_NAME, path: '/' },
            { name: 'کارت ویزیت‌ها', path: '/directory/business-cards' },
            { name: business.name, path: `/b/${encodeURIComponent(business.slug)}` },
          ]),
        ]}
      />
      <SiteHeader />
      <ViewTracker slug={business.slug} metric="PROFILE_VIEW" />
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <Card className="overflow-hidden">
          <div className="relative h-36 bg-secondary">
            {cover?.url ? (
              <img
                src={cover.url}
                alt={`تصویر ${business.name}`}
                className="size-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : null}
          </div>
          <div className="relative px-5 pb-6 sm:px-8">
            <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-surface border-4 border-card bg-secondary text-3xl font-bold text-brand">
                  {logo?.url ? (
                    <img
                      src={logo.url}
                      alt={`لوگوی ${business.name}`}
                      className="size-full object-cover"
                      fetchPriority="high"
                    />
                  ) : (
                    business.name.slice(0, 1)
                  )}
                </div>
                <div className="space-y-1 pb-1">
                  <h1 className="text-2xl font-bold sm:text-3xl">{business.name}</h1>
                  <p className="text-sm text-muted-foreground">
                    {business.tagline ?? business.card?.headline ?? 'کسب‌وکار در شمالی‌کارد'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pb-1">
                {business.city ? (
                  <Badge className="gap-1 rounded-full bg-secondary px-3 py-1">
                    <MapPin className="size-3.5" aria-hidden />
                    {business.city.name}
                  </Badge>
                ) : null}
                {business.category ? (
                  <Badge className="rounded-full bg-secondary px-3 py-1">
                    {business.category.name}
                  </Badge>
                ) : null}
                {business.profile?.ratingEnabled && business.rating !== null ? (
                  <Badge variant="warning" className="gap-1 rounded-full bg-warning/10 px-3 py-1">
                    <Star className="size-3.5 fill-current" aria-hidden />
                    {faDecimal(business.rating)}
                    <span className="text-muted-foreground">
                      ({faNumber(business.reviewCount)})
                    </span>
                  </Badge>
                ) : null}
              </div>
            </div>

            <p className="mt-5 max-w-3xl text-sm leading-7 text-muted-foreground">
              {business.description ?? business.profile?.about ?? business.card?.about ?? ''}
            </p>
          </div>
        </Card>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-5">
            {business.card?.isActive ? <CardSection business={business} /> : null}
            {business.card?.isActive &&
            business.card.bankCardInCard &&
            business.card.bankCardNumber ? (
              <BankCardSection business={business} />
            ) : null}
            {business.bioLink?.isActive &&
            (business.bioLink.links.length > 0 || business.card?.bankCardInBioLink) ? (
              <BioLinkSection business={business} />
            ) : null}
            {business.profile ? <ProfileSection business={business} /> : null}
            {business.profile?.galleryEnabled && gallery.length > 0 ? (
              <GallerySection items={gallery} businessName={business.name} />
            ) : null}
          </div>

          <aside className="space-y-5">
            {business.card?.isActive ? <ContactSection business={business} /> : null}
            {business.contactInfoEnabled === false ? <ContactLocked /> : null}
            {business.profile?.reviewsEnabled ? <ReviewsSection business={business} /> : null}
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function CardSection({ business }: { business: BusinessDetail }) {
  const card = business.card;
  if (!card) return null;
  const cardPhones = card.phones?.length ? card.phones : card.phone ? [card.phone] : [];

  return (
    <Card className="space-y-3 p-5">
      <ViewTracker slug={business.slug} metric="CARD_VIEW" />
      <SectionHeading title="کارت ویزیت" subtitle={card.headline ?? undefined} />
      {card.about ? <p className="text-sm leading-7 text-muted-foreground">{card.about}</p> : null}
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        {cardPhones.map((phone) => (
          <InfoRow
            key={phone}
            slug={business.slug}
            label="تلفن"
            value={phone}
            href={`tel:${phone}`}
            ltr
          />
        ))}
        {card.whatsapp ? (
          <InfoRow
            slug={business.slug}
            label="واتساپ"
            value={card.whatsapp}
            href={`https://wa.me/${card.whatsapp.replace(/\D/g, '')}`}
            ltr
          />
        ) : null}
        {card.website ? (
          <InfoRow
            slug={business.slug}
            label="وب‌سایت"
            value={card.website}
            href={card.website}
            ltr
          />
        ) : null}
        {card.email ? (
          <InfoRow
            slug={business.slug}
            label="ایمیل"
            value={card.email}
            href={`mailto:${card.email}`}
            ltr
          />
        ) : null}
        {card.address ? <InfoRow label="نشانی" value={card.address} /> : null}
      </div>
      {card.socialLinks.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {card.socialLinks.map((link) => (
            <TrackedContactLink
              slug={business.slug}
              key={`${link.label}-${link.url}`}
              href={linkHref(link.type, link.url)}
              target="_blank"
              rel="noreferrer"
              className="focus-ring flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs transition-colors hover:border-brand/40 hover:text-brand"
            >
              {linkTypeMeta(link.type) ? (
                <SocialIcon type={link.type ?? ''} className="size-3.5" />
              ) : null}
              {link.label || linkTypeMeta(link.type)?.label}
            </TrackedContactLink>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

function BankCardSection({ business }: { business: BusinessDetail }) {
  const card = business.card;
  if (!card?.bankCardNumber) return null;

  return (
    <Card className="space-y-3 p-5">
      <SectionHeading title="کارت به کارت" subtitle="پرداخت مستقیم به حساب کسب‌وکار" />
      <CardToCard
        number={card.bankCardNumber}
        holder={card.bankCardHolder ?? undefined}
        sheba={card.bankSheba ?? undefined}
        bank={card.bankName ?? undefined}
      />
    </Card>
  );
}

function BioLinkSection({ business }: { business: BusinessDetail }) {
  const bioLink = business.bioLink;
  if (!bioLink) return null;
  const card = business.card;
  // If the owner asked for the card on both surfaces, the business page shows
  // it once in the business-card section and not again inside the biolink.
  const showBankCard = Boolean(
    card?.bankCardInBioLink && !card.bankCardInCard && card.bankCardNumber,
  );

  return (
    <Card className="space-y-3 p-5">
      <ViewTracker slug={business.slug} metric="BIOLINK_VIEW" />
      <SectionHeading title={bioLink.title ?? 'بیولینک'} subtitle={bioLink.bio ?? undefined} />
      {bioLink.links.length > 0 ? (
        <div className="grid gap-2">
          {bioLink.links.map((link) => (
            <TrackedContactLink
              slug={business.slug}
              key={`${link.label}-${link.url}`}
              href={linkHref(link.type, link.url)}
              target="_blank"
              rel="noreferrer"
              className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 text-sm font-semibold transition-colors hover:bg-accent"
            >
              <span>{link.label}</span>
              <ExternalLink className="size-4 text-brand" aria-hidden />
            </TrackedContactLink>
          ))}
        </div>
      ) : null}
      {showBankCard && card ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold">کارت به کارت</p>
          <CardToCard
            number={card.bankCardNumber ?? ''}
            holder={card.bankCardHolder ?? undefined}
            sheba={card.bankSheba ?? undefined}
            bank={card.bankName ?? undefined}
          />
        </div>
      ) : null}
      <Link
        href={`/bio/${business.slug}`}
        className="focus-ring inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
      >
        مشاهده صفحه بیولینک
        <ExternalLink className="size-4" aria-hidden />
      </Link>
    </Card>
  );
}

function ProfileSection({ business }: { business: BusinessDetail }) {
  const profile = business.profile;
  if (!profile) return null;

  return (
    <Card className="space-y-3 p-5">
      <SectionHeading title="درباره کسب‌وکار" subtitle={profile.headline ?? undefined} />
      <p className="text-sm leading-7 text-muted-foreground">
        {profile.about ?? business.description ?? business.card?.about ?? 'توضیحی ثبت نشده است.'}
      </p>
    </Card>
  );
}

function GallerySection({ items, businessName }: { items: BusinessMedia[]; businessName: string }) {
  return (
    <Card className="space-y-3 p-5">
      <SectionHeading title="گالری تصاویر" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((item) => (
          <img
            key={item.id}
            src={item.url ?? ''}
            alt={`تصویر گالری ${businessName}`}
            className="aspect-square w-full rounded-control object-cover"
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
    </Card>
  );
}

function ContactSection({ business }: { business: BusinessDetail }) {
  const card = business.card;
  if (!card) return null;

  const hasContact = card.phone || card.whatsapp || card.website || card.email || card.address;
  if (!hasContact) return null;

  return (
    <Card className="space-y-3 p-5">
      <h2 className="text-lg font-bold">تماس سریع</h2>
      <div className="space-y-2 text-sm">
        {card.phone ? (
          <ContactRow
            slug={business.slug}
            icon={Phone}
            label="تلفن"
            value={card.phone}
            href={`tel:${card.phone}`}
            ltr
          />
        ) : null}
        {card.whatsapp ? (
          <ContactRow
            slug={business.slug}
            icon={MessageCircle}
            label="واتساپ"
            value={card.whatsapp}
            href={`https://wa.me/${card.whatsapp.replace(/\D/g, '')}`}
            ltr
          />
        ) : null}
        {card.website ? (
          <ContactRow
            slug={business.slug}
            icon={Globe}
            label="وب‌سایت"
            value={card.website}
            href={card.website}
            ltr
          />
        ) : null}
        {card.email ? (
          <ContactRow
            slug={business.slug}
            icon={Mail}
            label="ایمیل"
            value={card.email}
            href={`mailto:${card.email}`}
            ltr
          />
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
    </Card>
  );
}

function ContactRow({
  slug,
  icon: Icon,
  label,
  value,
  href,
  ltr,
}: {
  slug: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  href: string;
  ltr?: boolean;
}) {
  return (
    <TrackedContactLink
      slug={slug}
      href={href}
      target={href.startsWith('http') ? '_blank' : undefined}
      rel={href.startsWith('http') ? 'noreferrer' : undefined}
      className="focus-ring flex min-h-11 items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3 transition-colors hover:bg-accent"
    >
      <span className="inline-flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </span>
      <span dir={ltr ? 'ltr' : undefined} className="max-w-[60%] truncate font-semibold">
        {value}
      </span>
    </TrackedContactLink>
  );
}

function ContactLocked() {
  return (
    <Card className="space-y-2 p-5 text-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Lock className="size-4 text-warning" aria-hidden />
        راه‌های تماس
      </h2>
      <p className="leading-7 text-muted-foreground">
        نمایش راه‌های تماس در طرح رایگان غیرفعال است. برای نمایش تلفن، وب‌سایت و شبکه‌های اجتماعی،
        طرح این کسب‌وکار باید به اکو یا پلاس ارتقا یابد.
      </p>
    </Card>
  );
}

function ReviewsSection({ business }: { business: BusinessDetail }) {
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">نظرات کاربران</h2>
        {business.profile?.ratingEnabled && business.rating !== null ? (
          <Badge variant="warning" className="gap-1 rounded-full bg-warning/10 px-2 py-1">
            <Star className="size-3.5 fill-current" aria-hidden />
            {faDecimal(business.rating)}
          </Badge>
        ) : null}
      </div>
      {business.reviews.length === 0 ? (
        <p className="rounded-control bg-secondary px-4 py-6 text-center text-sm text-muted-foreground">
          هنوز نظر منتشرشده‌ای ثبت نشده است.
        </p>
      ) : (
        <div className="space-y-3">
          {business.reviews.map((review) => (
            <article key={review.id} className="rounded-control bg-secondary p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">
                  {review.authorName ?? 'کاربر شمالی‌کارد'}
                </span>
                <span
                  className="inline-flex items-center gap-0.5 text-brand"
                  aria-label={`${faNumber(review.rating)} از ۵ ستاره`}
                >
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star
                      key={index}
                      className={
                        index < review.rating
                          ? 'size-3.5 fill-current'
                          : 'size-3.5 text-muted-foreground/40'
                      }
                      aria-hidden
                    />
                  ))}
                </span>
              </div>
              {review.comment ? (
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{review.comment}</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
      <ReviewForm slug={business.slug} />
    </Card>
  );
}

function SectionHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="border-b border-border pb-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}

function InfoRow({
  slug,
  label,
  value,
  href,
  ltr,
}: {
  slug?: string;
  label: string;
  value: string;
  href?: string;
  ltr?: boolean;
}) {
  const content = (
    <>
      <span className="text-muted-foreground">{label}</span>
      <span dir={ltr ? 'ltr' : undefined} className="font-semibold">
        {value}
      </span>
    </>
  );

  return (
    <div className="flex items-center justify-between gap-3 rounded-control bg-secondary px-4 py-3">
      {href ? (
        slug ? (
          <TrackedContactLink
            slug={slug}
            href={href}
            className="focus-ring flex w-full items-center justify-between gap-3"
          >
            {content}
          </TrackedContactLink>
        ) : (
          <a href={href} className="focus-ring flex w-full items-center justify-between gap-3">
            {content}
          </a>
        )
      ) : (
        content
      )}
    </div>
  );
}

function firstMedia(
  business: BusinessDetail,
  kinds: BusinessMedia['kind'][],
): BusinessMedia | null {
  return business.media.find((item) => item.url && kinds.includes(item.kind)) ?? null;
}
