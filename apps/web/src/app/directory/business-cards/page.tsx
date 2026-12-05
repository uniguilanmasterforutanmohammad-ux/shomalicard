import type { Metadata } from 'next';
import { DirectoryFiltersForm } from '@/components/directory-filters';
import { DirectoryExplorer } from '@/components/directory-explorer';
import { EmptyState } from '@/components/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { JsonLd } from '@/components/seo/json-ld';
import { getBusinessCards, getDirectoryFilters } from '@/lib/server-api';
import { breadcrumbJsonLd, directoryItemListJsonLd, SITE_NAME } from '@/lib/seo';
import type { DirectoryEntry, DirectorySort } from '@/lib/types';

const BASE_PATH = '/directory/business-cards';
const DESCRIPTION =
  'فهرست کارت ویزیت دیجیتال کسب‌وکارها؛ بر اساس شهر، دسته‌بندی، امتیاز و تعداد نظرات جستجو کنید و صفحه هر کسب‌وکار را ببینید.';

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
    title: 'دایرکتوری کارت ویزیت‌ها',
    description: DESCRIPTION,
    alternates: { canonical: BASE_PATH },
    openGraph: {
      type: 'website',
      locale: 'fa_IR',
      siteName: SITE_NAME,
      title: 'دایرکتوری کارت ویزیت‌ها',
      description: DESCRIPTION,
      url: BASE_PATH,
    },
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export default async function BusinessCardsPage({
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
    getBusinessCards({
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
    title: item.name,
    subtitle: item.headline ?? item.tagline,
    description: item.description,
    city: item.city,
    category: item.category,
    imageUrl: item.logoUrl,
    phone: item.phone,
    website: item.website,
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
            directoryItemListJsonLd('کارت ویزیت کسب‌وکارها', entries),
            breadcrumbJsonLd([
              { name: SITE_NAME, path: '/' },
              { name: 'کارت ویزیت‌ها', path: BASE_PATH },
            ]),
          ]}
        />
      ) : null}
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <header className="mb-6 space-y-2">
          <h1 className="text-2xl font-extrabold sm:text-3xl">کارت ویزیت کسب‌وکارها</h1>
          <p className="text-sm text-muted-foreground">
            کسب‌وکارها را بر اساس نام، شهر و دسته‌بندی پیدا کنید.
          </p>
        </header>

        <DirectoryFiltersForm
          action="/directory/business-cards"
          filters={filters}
          values={{ q: params.q, city: params.city, category: params.category, sort }}
        />

        {entries.length > 0 ? (
          <DirectoryExplorer entries={entries} variant="business-cards" />
        ) : (
          <div className="mt-6">
            <EmptyState
              title="کارت ویزیتی پیدا نشد"
              description="با فیلترهای دیگری جستجو کنید یا اولین کسب‌وکار خود را بسازید."
              actionHref="/auth"
              actionLabel="ساخت کسب‌وکار"
            />
          </div>
        )}

        <Pagination
          basePath="/directory/business-cards"
          params={{ q: params.q, city: params.city, category: params.category, sort }}
          page={data?.meta.page ?? page}
          total={data?.meta.totalPages ?? 1}
        />
      </main>
      <SiteFooter />
    </>
  );
}
