import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, fa } from '@/lib/utils';
import { buttonClasses } from './button';

interface BaseProps {
  page: number;
  total: number;
  /** Pages shown around the current one. */
  siblings?: number;
  size?: 'sm' | 'md';
  className?: string;
}

interface ControlledProps extends BaseProps {
  onChange: (page: number) => void;
  basePath?: never;
  params?: never;
}

interface LinkProps extends BaseProps {
  basePath: string;
  params?: Record<string, string | undefined>;
  onChange?: never;
}

export type PaginationProps = ControlledProps | LinkProps;

function range(page: number, total: number, siblings: number): (number | '…')[] {
  const pages = new Set<number>([1, total]);
  for (let p = page - siblings; p <= page + siblings; p++) if (p >= 1 && p <= total) pages.add(p);
  const sorted = Array.from(pages).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

/**
 * صفحه‌بندی. With `onChange` it renders controlled buttons (client tables); with
 * `basePath` it renders links that preserve the current query (server pages).
 * «قبلی» points right and «بعدی» points left, as reading order demands.
 */
export function Pagination(props: PaginationProps) {
  if (props.onChange) return <ControlledPagination {...props} />;
  return <LinkPagination {...props} />;
}

function ControlledPagination({
  page,
  total,
  onChange,
  siblings = 1,
  size = 'md',
  className,
}: ControlledProps) {
  const btn = cn(
    size === 'sm' ? 'size-8 text-xs' : 'size-9 text-sm',
    'flex cursor-pointer items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40',
  );
  return (
    <nav aria-label="صفحه‌بندی" className={cn('flex items-center gap-1', className)}>
      <button
        type="button"
        aria-label="صفحه‌ی قبل"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={btn}
      >
        <ChevronRight className="size-4" />
      </button>
      {range(page, total, siblings).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="px-1 text-muted-foreground">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onChange(p)}
            className={cn(
              btn,
              p === page &&
                'border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary hover:text-primary-foreground',
            )}
          >
            {fa(p)}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="صفحه‌ی بعد"
        disabled={page >= total}
        onClick={() => onChange(page + 1)}
        className={btn}
      >
        <ChevronLeft className="size-4" />
      </button>
    </nav>
  );
}

function LinkPagination({ basePath, params = {}, page, total, className }: LinkProps) {
  if (total <= 1) return null;

  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) query.set(key, value);
    }
    query.set('page', String(target));
    return `${basePath}?${query.toString()}`;
  };

  return (
    <nav
      className={cn('mt-8 flex items-center justify-between gap-3 text-sm', className)}
      aria-label="صفحه‌بندی"
    >
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={buttonClasses('outline', 'sm')}>
          <ChevronRight className="size-4" aria-hidden />
          قبلی
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted-foreground">
        صفحه {fa(page)} از {fa(total)}
      </span>
      {page < total ? (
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
