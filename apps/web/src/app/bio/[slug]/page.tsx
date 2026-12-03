import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BioLinkSinglePage } from '@/components/bio-link-single-page';
import { getPublicBusiness } from '@/lib/server-api';
import { SITE_NAME, SITE_URL } from '@/lib/seo';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const business = await getPublicBusiness(slug);
  if (!business || !business.bioLink?.isActive) return { title: 'بیولینک پیدا نشد' };

  const title = business.bioLink.title ?? business.name;
  const description =
    business.bioLink.bio ?? business.tagline ?? `بیولینک ${business.name} در ${SITE_NAME}`;
  const path = `/bio/${business.slug}`;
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
    twitter: {
      card: 'summary',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
    robots: { index: true, follow: true },
  };
}

export default async function BioLinkPage({ params }: PageProps) {
  const { slug } = await params;
  const business = await getPublicBusiness(slug);
  if (!business || !business.bioLink?.isActive) notFound();

  return (
    <BioLinkSinglePage
      business={business}
      url={`${SITE_URL.replace(/\/$/, '')}/bio/${business.slug}`}
    />
  );
}
