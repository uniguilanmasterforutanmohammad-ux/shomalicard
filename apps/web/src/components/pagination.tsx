import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buttonClasses } from '@/components/ui/button';
import { faNumber } from '@/lib/utils';

interface Props {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  totalPages: number;
}

export function Pagination({ basePath, params, page, totalPages }: Props) {
  if (totalPages <= 1) return null;

  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) query.set(key, value);
    }
    query.set('page', String(target));
    return `${basePath}?${query.toString()}`;
  };

  return (
    <nav className="mt-8 flex items-center justify-between gap-3 text-sm" aria-label="صفحه‌بندی">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={buttonClasses('outline', 'sm')}>
          <ChevronRight className="size-4" aria-hidden />
          قبلی
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted-foreground">
        صفحه {faNumber(page)} از {faNumber(totalPages)}
      </span>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className={buttonClasses('outline', 'sm')}>
          بعدی
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
