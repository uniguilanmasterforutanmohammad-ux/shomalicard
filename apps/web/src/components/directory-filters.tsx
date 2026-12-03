'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { cn, faNumber } from '@/lib/utils';
import type { DirectoryFilters, DirectorySort } from '@/lib/types';

interface Props {
  action: string;
  filters: DirectoryFilters | null;
  values: { q?: string; city?: string; category?: string; sort?: DirectorySort };
}

const SORT_OPTIONS: { value: DirectorySort; label: string }[] = [
  { value: 'newest', label: 'جدیدترین' },
  { value: 'alpha', label: 'الفبا' },
  { value: 'rating', label: 'امتیاز بالاتر' },
  { value: 'reviews', label: 'تعداد نظرات' },
];

export function DirectoryFiltersForm({ action, filters, values }: Props) {
  const [open, setOpen] = useState(false);
  const activeFilterCount = [
    values.city,
    values.category,
    values.sort !== 'newest' ? values.sort : null,
  ].filter(Boolean).length;
  const hasFilters = Boolean(values.q || activeFilterCount);

  return (
    <div className="sticky top-16 z-30 -mx-4 mb-4 border-b border-border bg-background/90 px-4 py-1.5 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <form
        action={action}
        method="get"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-2"
      >
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 md:contents">
          <div className="relative min-w-0 flex-1">
            <label className="sr-only" htmlFor="q">
              جستجو
            </label>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="q"
              name="q"
              defaultValue={values.q}
              placeholder="جستجوی نام کسب‌وکار…"
              className="h-10! rounded-full! bg-background/60! ps-9 pe-3 text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="directory-filter-fields"
            className={cn(
              'focus-ring inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border-line-field border-input bg-field px-3 text-xs font-medium text-foreground shadow-field transition-colors hover:bg-accent md:hidden',
              open && 'border-brand/50 bg-brand/10 text-brand',
            )}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            فیلتر
            {activeFilterCount > 0 ? (
              <span className="grid size-5 place-items-center rounded-full bg-brand text-[10px] font-bold text-brand-foreground">
                {faNumber(activeFilterCount)}
              </span>
            ) : null}
          </button>

          <div
            id="directory-filter-fields"
            className={cn(
              'order-last w-full grid-cols-2 gap-2 sm:grid-cols-3 md:order-none md:flex md:w-auto md:flex-[1.6] md:items-center',
              open ? 'grid' : 'hidden md:flex',
            )}
          >
            <div className="min-w-0">
              <label className="sr-only" htmlFor="city">
                شهر
              </label>
              <Select
                id="city"
                name="city"
                defaultValue={values.city ?? ''}
                className="h-10! rounded-full! bg-background/60! text-xs"
              >
                <option value="">همه شهرها</option>
                {filters?.cities.map((city) => (
                  <option key={city.slug} value={city.slug}>
                    {city.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="min-w-0">
              <label className="sr-only" htmlFor="category">
                دسته‌بندی
              </label>
              <Select
                id="category"
                name="category"
                defaultValue={values.category ?? ''}
                className="h-10! rounded-full! bg-background/60! text-xs"
              >
                <option value="">همه دسته‌ها</option>
                {filters?.categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="col-span-2 min-w-0 sm:col-span-1">
              <label className="sr-only" htmlFor="sort">
                مرتب‌سازی
              </label>
              <Select
                id="sort"
                name="sort"
                defaultValue={values.sort ?? 'newest'}
                className="h-10! rounded-full! bg-background/60! text-xs"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <Button type="submit" size="sm" className="shrink-0 rounded-full! px-3 sm:px-4">
            <Search className="size-4" aria-hidden />
            <span className="hidden sm:inline">جستجو</span>
          </Button>

          {hasFilters ? (
            <Link
              href={action}
              className="focus-ring inline-flex size-10 shrink-0 items-center justify-center rounded-full border-line-field border-input bg-field text-muted-foreground shadow-field transition-colors hover:bg-accent hover:text-foreground"
              aria-label="پاک کردن فیلترها"
              title="پاک کردن فیلترها"
            >
              <X className="size-4" aria-hidden />
            </Link>
          ) : null}
        </div>
      </form>
    </div>
  );
}
