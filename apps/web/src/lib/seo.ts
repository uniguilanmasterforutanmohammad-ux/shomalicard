import type { BusinessDetail, DirectoryEntry } from './types';

export const SITE_NAME = 'شمالی‌کارد';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:8080').replace(
  /\/$/,
  '',
);
export const SITE_TAGLINE = 'کارت ویزیت دیجیتال، بیولینک و صفحه اختصاصی کسب‌وکارها';
export const SITE_DESCRIPTION =
  'شمالی‌کارد به هر کسب‌وکار یک کارت ویزیت دیجیتال، یک بیولینک و یک صفحه اختصاصی می‌دهد؛ همراه با نظرات واقعی مشتریان، امتیاز ستاره‌ای و گالری تصاویر.';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

export function absoluteUrl(path = '/'): string {
  if (path.startsWith('http')) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function businessUrl(slug: string): string {
  return `${SITE_URL}/b/${encodeURIComponent(slug)}`;
}

export const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/icon.svg`,
  description: SITE_DESCRIPTION,
  areaServed: { '@type': 'Country', name: 'ایران' },
  knowsLanguage: 'fa-IR',
};

export const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  inLanguage: 'fa-IR',
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SITE_URL}/directory/business-cards?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
};

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

interface ItemListEntry {
  name: string;
  path: string;
  imageUrl?: string | null;
  description?: string | null;
}

export function itemListJsonLd(name: string, entries: ItemListEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: entries.length,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    itemListElement: entries.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      url: absoluteUrl(entry.path),
      ...(entry.imageUrl ? { image: entry.imageUrl } : {}),
      ...(entry.description ? { description: entry.description } : {}),
    })),
  };
}

export function localBusinessJsonLd(business: BusinessDetail) {
  const logo = business.media.find((item) => item.url && item.kind === 'LOGO')?.url ?? null;
  const cover = business.media.find((item) => item.url && item.kind === 'COVER')?.url ?? null;
  const card = business.card;
  const ratingVisible = business.profile?.ratingEnabled !== false && business.rating !== null;

  const sameAs = (card?.socialLinks ?? [])
    .map((link) => link.url)
    .filter((url): url is string => Boolean(url));
  if (card?.website) sameAs.push(card.website);

  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${businessUrl(business.slug)}#business`,
    name: business.name,
    url: businessUrl(business.slug),
    inLanguage: 'fa-IR',
    ...(business.tagline || business.description
      ? { description: business.tagline ?? business.description ?? undefined }
      : {}),
    ...(logo ? { logo } : {}),
    ...(cover ? { image: cover } : {}),
    ...(business.publishedAt ? { datePublished: business.publishedAt } : {}),
    ...(card?.phone ? { telephone: card.phone } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(business.city || card?.address
      ? {
          address: {
            '@type': 'PostalAddress',
            addressCountry: 'IR',
            ...(business.city ? { addressLocality: business.city.name } : {}),
            ...(card?.address ? { streetAddress: card.address } : {}),
          },
        }
      : {}),
    ...(business.category
      ? {
          knowsAbout: business.category.name,
          additionalType: `${SITE_URL}/directory/business-cards?category=${business.category.slug}`,
        }
      : {}),
    ...(ratingVisible
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: business.rating,
            reviewCount: business.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    ...(business.reviews.length > 0
      ? {
          review: business.reviews.slice(0, 10).map((review) => ({
            '@type': 'Review',
            author: { '@type': 'Person', name: review.authorName ?? 'کاربر شمالی‌کارد' },
            datePublished: review.createdAt,
            reviewRating: {
              '@type': 'Rating',
              ratingValue: review.rating,
              bestRating: 5,
              worstRating: 1,
            },
            ...(review.comment ? { reviewBody: review.comment } : {}),
          })),
        }
      : {}),
  };
}

export function directoryItemListJsonLd(title: string, entries: DirectoryEntry[]) {
  return itemListJsonLd(
    title,
    entries.map((entry) => ({
      name: entry.title,
      path: `/b/${entry.slug}`,
      imageUrl: entry.imageUrl,
      description: entry.description ?? entry.subtitle,
    })),
  );
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}
