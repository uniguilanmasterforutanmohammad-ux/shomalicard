import type { Metadata } from 'next';
import { DirectoryFiltersForm } from '@/components/directory-filters';
import { DirectoryExplorer } from '@/components/directory-explorer';
import { EmptyState } from '@/components/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { JsonLd } from '@/components/seo/json-ld';
import { getBiolinks, getDirectoryFilters } from '@/lib/server-api';
import { breadcrumbJsonLd, directoryItemListJsonLd, SITE_NAME } from '@/lib/seo';
import type { DirectoryEntry, DirectorySort } from '@/lib/types';

const BASE_PATH = '/directory/biolinks';
const DESCRIPTION =
  'فهرست بیولینک کسب‌وکارها؛ صفحه‌های سبک و موبایل‌پسند برای دسترسی سریع به لینک‌ها و راه‌های تماس، با جستجو بر اساس شهر و دسته‌بندی.';

interface SearchParams {
  q?: string;
  city?: string;
  category?: string;
  sort?: string;
  page?: string;
}

const PAGE_SIZE = 12;
const SORTS: DirectorySort[] = ['newest', 'alpha', 'rating', 'reviews'];

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const filtered = Boolean(
    params.q || params.city || params.category || params.sort || params.page,
  );

  return {
    title: 'دایرکتوری بیولینک‌ها',
    description: DESCRIPTION,
    alternates: { canonical: BASE_PATH },
    openGraph: {
      type: 'website',
      locale: 'fa_IR',
      siteName: SITE_NAME,
      title: 'دایرکتوری بیولینک‌ها',
      description: DESCRIPTION,
      url: BASE_PATH,
    },
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export default async function BiolinksPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const page = Math.max(Number(params.page ?? '1') || 1, 1);
  const sort: DirectorySort = SORTS.includes(params.sort as DirectorySort)
    ? (params.sort as DirectorySort)
    : 'newest';

  const [data, filters] = await Promise.all([
    getBiolinks({
      q: params.q,
      city: params.city,
      category: params.category,
      sort,
      page: String(page),
      limit: String(PAGE_SIZE),
    }),
    getDirectoryFilters(),
  ]);

  const items = data?.items ?? [];
  const entries: DirectoryEntry[] = items.map((item) => ({
    id: item.id,
    slug: item.slug,
    title: item.title,
    subtitle: item.bio ?? item.tagline,
    description: item.bio,
    city: item.city,
    category: item.category,
    imageUrl: item.avatarUrl,
    phone: null,
    website: null,
    rating: item.rating,
    reviewCount: item.reviewCount,
    likeCount: item.likeCount,
    saveCount: item.saveCount,
    boost: item.boost,
  }));

  const showListJsonLd = !params.q && !params.city && !params.category && page === 1;

  return (
    <>
      {showListJsonLd ? (
        <JsonLd
          data={[
            directoryItemListJsonLd('بیولینک کسب‌وکارها', entries),
            breadcrumbJsonLd([
              { name: SITE_NAME, path: '/' },
              { name: 'بیولینک‌ها', path: BASE_PATH },
            ]),
          ]}
        />
      ) : null}
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <header className="mb-6 space-y-2">
          <h1 className="text-2xl font-extrabold sm:text-3xl">بیولینک کسب‌وکارها</h1>
          <p className="text-sm text-muted-foreground">
            صفحه‌های سبک و موبایل‌پسند کسب‌وکارها را بر اساس شهر و دسته‌بندی مرور کنید.
          </p>
        </header>

        <DirectoryFiltersForm
          action="/directory/biolinks"
          filters={filters}
          values={{ q: params.q, city: params.city, category: params.category, sort }}
        />

        {entries.length > 0 ? (
          <DirectoryExplorer entries={entries} variant="biolinks" />
        ) : (
          <div className="mt-6">
            <EmptyState
              title="بیولینکی پیدا نشد"
              description="با فیلترهای دیگری جستجو کنید یا اولین بیولینک خود را بسازید."
              actionHref="/auth"
              actionLabel="ساخت بیولینک"
            />
          </div>
        )}

        <Pagination
          basePath="/directory/biolinks"
          params={{ q: params.q, city: params.city, category: params.category, sort }}
          page={data?.meta.page ?? page}
          total={data?.meta.totalPages ?? 1}
        />
      </main>
      <SiteFooter />
    </>
  );
}
