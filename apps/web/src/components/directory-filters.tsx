import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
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
  return (
    <form
      action={action}
      method="get"
      className="rounded-surface border-line border-border bg-card p-4 shadow-surface"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
        <div className="relative">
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
            className="ps-10"
          />
        </div>

        <div>
          <label className="sr-only" htmlFor="city">
            شهر
          </label>
          <Select id="city" name="city" defaultValue={values.city ?? ''}>
            <option value="">همه شهرها</option>
            {filters?.cities.map((city) => (
              <option key={city.slug} value={city.slug}>
                {city.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="sr-only" htmlFor="category">
            دسته‌بندی
          </label>
          <Select id="category" name="category" defaultValue={values.category ?? ''}>
            <option value="">همه دسته‌ها</option>
            {filters?.categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="sr-only" htmlFor="sort">
            مرتب‌سازی
          </label>
          <Select id="sort" name="sort" defaultValue={values.sort ?? 'newest'}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex gap-2">
          <Button type="submit" className="flex-1">
            <Search className="size-4" aria-hidden />
            جستجو
          </Button>
          <Link
            href={action}
            className={buttonClasses('outline', 'md', 'px-3')}
            aria-label="پاک کردن فیلترها"
            title="پاک کردن فیلترها"
          >
            <X className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </form>
  );
}
