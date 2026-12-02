import type {
  BioLinkItem,
  BusinessCardItem,
  BusinessDetail,
  DirectoryFilters,
  DirectoryMeta,
  PublicSitemapResponse,
} from './types';

const INTERNAL_API = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

interface DirectoryResponse<T> {
  items: T[];
  meta: DirectoryMeta;
}

async function fetchFromApi<T>(
  path: string,
  params: Record<string, string | undefined>,
): Promise<T | null> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }

  try {
    const response = await fetch(`${INTERNAL_API}/api/v1${path}?${query.toString()}`, {
      cache: 'no-store',
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export function getBusinessCards(params: Record<string, string | undefined>) {
  return fetchFromApi<DirectoryResponse<BusinessCardItem>>('/directory/business-cards', params);
}

export function getBiolinks(params: Record<string, string | undefined>) {
  return fetchFromApi<DirectoryResponse<BioLinkItem>>('/directory/biolinks', params);
}

export function getDirectoryFilters() {
  return fetchFromApi<DirectoryFilters>('/directory/filters', {});
}

export function getPublicSitemap() {
  return fetchFromApi<PublicSitemapResponse>('/public/businesses/sitemap', {});
}

export function getPublicBusiness(slug: string) {
  return fetchFromApi<BusinessDetail>(
    `/public/businesses/${encodeURIComponent(decodeSlug(slug))}`,
    {},
  );
}

/**
 * Next.js can hand dynamic route params to the page already percent-encoded
 * (while `generateMetadata` receives the decoded value). Normalize both cases
 * so non-ASCII slugs are not encoded twice.
 */
function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}
