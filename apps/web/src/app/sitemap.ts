import type { MetadataRoute } from 'next';
import { getPublicSitemap } from '@/lib/server-api';
import { SITE_URL } from '@/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    {
      url: `${SITE_URL}/directory/business-cards`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/directory/biolinks`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
  ];

  const data = await getPublicSitemap();
  const businesses: MetadataRoute.Sitemap = (data?.items ?? []).map((item) => ({
    url: `${SITE_URL}/b/${encodeURIComponent(item.slug)}`,
    lastModified: new Date(item.updatedAt),
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  return [...staticRoutes, ...businesses];
}
