'use client';

import { useId, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, MapPin, Search, Tags } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface HeroFilterOption {
  slug: string;
  name: string;
}

interface HeroSearchProps {
  title: React.ReactNode;
  description?: string;
  placeholder?: string;
  cities: HeroFilterOption[];
  categories: HeroFilterOption[];
  popular?: HeroFilterOption[];
  facts?: string[];
}

/** هیروی جست‌وجوی دایرکتوری با فیلتر شهر و دسته‌بندی. */
export function HeroSearch({
  title,
  description,
  placeholder = 'نام کسب‌وکار، خدمت یا شهر…',
  cities,
  categories,
  popular,
  facts,
}: HeroSearchProps) {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const router = useRouter();
  const id = useId();

  function submit(overrides?: { q?: string; city?: string; category?: string }) {
    const params = new URLSearchParams();
    const q = (overrides?.q ?? query).trim();
    const nextCity = overrides?.city ?? city;
    const nextCategory = overrides?.category ?? category;
    if (q) params.set('q', q);
    if (nextCity) params.set('city', nextCity);
    if (nextCategory) params.set('category', nextCategory);
    const suffix = params.toString();
    router.push(`/directory/business-cards${suffix ? `?${suffix}` : ''}`);
  }

  return (
    <section className="relative overflow-hidden px-6 py-16 text-center sm:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          background:
            'radial-gradient(60% 100% at 50% 0%, oklch(from var(--brand) l c h / 14%), transparent 70%)',
        }}
      />
      <div className="relative mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold leading-[1.3] sm:text-5xl sm:leading-[1.2]">{title}</h1>
        {description ? (
          <p className="mx-auto mt-4 max-w-xl leading-8 text-muted-foreground sm:text-lg">
            {description}
          </p>
        ) : null}

        <form
          role="search"
          className="mt-8 flex flex-col gap-2 rounded-2xl border border-border bg-card p-2 text-start shadow-[0_20px_60px_-30px_oklch(0_0_0/60%)] focus-within:ring-2 focus-within:ring-ring/60 sm:h-16 sm:flex-row sm:items-center sm:rounded-full sm:ps-5 sm:pe-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="flex h-12 items-center gap-2 sm:h-full sm:min-w-0 sm:flex-1">
            <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <label htmlFor={id} className="sr-only">
              جست‌وجو
            </label>
            <input
              id={id}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={placeholder}
              className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
            <FilterSelect
              icon={MapPin}
              label="شهر"
              placeholder="همه شهرها"
              value={city}
              onChange={setCity}
              options={cities}
            />
            <FilterSelect
              icon={Tags}
              label="دسته‌بندی"
              placeholder="همه دسته‌ها"
              value={category}
              onChange={setCategory}
              options={categories}
            />
          </div>

          <Button type="submit" className="h-12 rounded-full px-6 sm:h-11">
            جست‌وجو
          </Button>
        </form>

        {popular && popular.length > 0 ? (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-muted-foreground">پرجست‌وجوها</span>
            {popular.map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => {
                  setCategory(item.slug);
                  submit({ category: item.slug });
                }}
                className="cursor-pointer rounded-full border border-border px-3 py-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : null}

        {facts && facts.length > 0 ? (
          <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {facts.map((fact) => (
              <li key={fact} className="flex items-center gap-2">
                <span aria-hidden className="size-1.5 rounded-full bg-brand" />
                {fact}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

function FilterSelect({
  icon: Icon,
  label,
  placeholder,
  value,
  onChange,
  options,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  options: HeroFilterOption[];
}) {
  return (
    <div
      className={cn(
        'relative flex h-12 items-center gap-1.5 rounded-full border border-border bg-background px-3',
        'sm:h-11 sm:border-0 sm:bg-transparent sm:px-2',
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pe-5 text-base outline-none sm:text-sm"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.slug} value={option.slug}>
            {option.name}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2 size-4 text-muted-foreground" />
    </div>
  );
}
