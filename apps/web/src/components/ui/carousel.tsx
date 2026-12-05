'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, faNumber } from '@/lib/utils';

export interface CarouselProps {
  children: React.ReactNode[];
  /** Fraction of the viewport each slide takes (1 = one per view, 0.5 = two). */
  slideWidth?: number;
  /** Responsive width classes for each slide; overrides `slideWidth` when set. */
  slideClassName?: string;
  showDots?: boolean;
  showArrows?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * اسلایدر. Native RTL scroll-snap: the first slide sits at the right and «بعدی» scrolls left.
 * In RTL, scrollLeft counts down from 0 into negatives, so we work with |scrollLeft|.
 */
export function Carousel({
  children,
  slideWidth = 1,
  slideClassName,
  showDots = true,
  showArrows = true,
  className,
  ariaLabel = 'اسلایدر',
}: CarouselProps) {
  const track = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(0);
  const [atStart, setAtStart] = React.useState(true);
  const [atEnd, setAtEnd] = React.useState(false);
  const count = React.Children.count(children);

  const step = () => {
    const first = track.current?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth : 0;
  };

  const sync = () => {
    const el = track.current;
    if (!el) return;
    const abs = Math.abs(el.scrollLeft);
    const size = step();
    setAtStart(abs < 2);
    setAtEnd(abs >= el.scrollWidth - el.clientWidth - 2);
    if (size > 0) setIndex(Math.min(count - 1, Math.round(abs / size)));
  };

  React.useEffect(() => {
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [count]);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const target = Math.max(0, Math.min(count - 1, i));
    el.scrollTo({ left: -target * step(), behavior: 'smooth' }); // negative = toward the left in RTL
  };

  const nav =
    'absolute top-1/2 z-10 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-background/80 text-foreground shadow backdrop-blur transition-opacity hover:bg-accent disabled:pointer-events-none disabled:opacity-30';

  return (
    <div
      className={cn('relative', className)}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
    >
      <div
        ref={track}
        onScroll={sync}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {React.Children.map(children, (child, i) => (
          <div
            key={i}
            className={cn('shrink-0 snap-start px-1.5', slideClassName)}
            style={slideClassName ? undefined : { width: `${slideWidth * 100}%` }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${faNumber(i + 1)} از ${faNumber(count)}`}
          >
            {child}
          </div>
        ))}
      </div>

      {showArrows && count > 1 ? (
        <>
          <button
            type="button"
            aria-label="قبلی"
            onClick={() => go(index - 1)}
            disabled={atStart}
            className={cn(nav, 'start-2')}
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="بعدی"
            onClick={() => go(index + 1)}
            disabled={atEnd}
            className={cn(nav, 'end-2')}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
        </>
      ) : null}

      {showDots && count > 1 ? (
        <div className="mt-3 flex justify-center gap-1.5">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`اسلاید ${faNumber(i + 1)}`}
              aria-current={i === index}
              onClick={() => go(i)}
              className={cn(
                'h-1.5 cursor-pointer rounded-full transition-all',
                i === index ? 'w-5 bg-foreground' : 'w-1.5 bg-foreground/30 hover:bg-foreground/50',
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
