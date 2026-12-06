'use client';

import * as React from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn, fa } from '@/lib/utils';

export type BottomNavItem = {
  value: string;
  label: string;
  icon: LucideIcon;
  /** آیکون حالت فعال، مثلاً نسخه‌ی پر. */
  activeIcon?: LucideIcon;
  /** نشان عددی؛ بالای ۹۹ به‌صورت «۹۹+» و مقدار true به‌صورت نقطه نمایش داده می‌شود. */
  badge?: number | boolean;
  href?: string;
  /** برای آیتم‌هایی که صفحه‌ی جدید باز نمی‌کنند، مثل «بیشتر» که drawer را باز می‌کند. */
  onClick?: () => void;
};

export interface BottomNavProps {
  items: BottomNavItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** دکمه‌ی برجسته‌ی وسط، مثل «ثبت آگهی». */
  action?: { label: string; icon: LucideIcon; onClick: () => void };
  /** «fixed» به پایین صفحه می‌چسبد (پیش‌فرض)؛ «static» در جریان صفحه قرار می‌گیرد. */
  position?: 'fixed' | 'static';
  /** پنهان‌کردن برچسب‌ها به‌جز تب فعال. */
  labels?: 'always' | 'active';
  className?: string;
}

function NavIcon({ icon, className }: { icon: LucideIcon; className?: string }) {
  return React.createElement(icon, { className, 'aria-hidden': true });
}

/**
 * نوار پایین موبایل. نوار تب اپ‌های موبایلی با حداکثر پنج آیتم، قرص زیر آیتم فعال،
 * نشان عددی، دکمه‌ی برجسته‌ی وسط و فاصله برای نوار خانه‌ی آیفون. آیتم اول در راست.
 */
export function BottomNav({
  items,
  value,
  defaultValue,
  onChange,
  action,
  position = 'fixed',
  labels = 'always',
  className,
}: BottomNavProps) {
  const [internal, setInternal] = React.useState(defaultValue ?? items[0]?.value);
  const current = value ?? internal;
  const half = Math.ceil(items.length / 2);
  const select = (next: string) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
  };

  const render = (item: BottomNavItem) => {
    const on = item.value === current;
    const badge =
      item.badge === true
        ? ''
        : typeof item.badge === 'number' && item.badge > 0
          ? item.badge > 99
            ? '۹۹+'
            : fa(item.badge)
          : null;
    const content = (
      <>
        <span
          className={cn(
            'relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-(--motion) ease-motion',
            on ? 'bg-primary/10 text-primary' : 'text-muted-foreground',
          )}
        >
          <NavIcon
            icon={on && item.activeIcon ? item.activeIcon : item.icon}
            className="size-[22px]"
          />
          {badge !== null && (
            <span
              className={cn(
                'absolute top-0.5 flex items-center justify-center rounded-full bg-destructive text-[10px] font-bold leading-none text-foreground ring-2 ring-background',
                badge ? 'end-2 h-4 min-w-4 px-1' : 'end-3.5 size-2',
              )}
            >
              {badge}
            </span>
          )}
        </span>
        <span
          className={cn(
            'text-[11px] leading-4 transition-opacity',
            on ? 'font-semibold text-foreground' : 'text-muted-foreground',
            labels === 'active' && !on && 'sr-only',
          )}
        >
          {item.label}
          {typeof item.badge === 'number' && item.badge > 0 && (
            <span className="sr-only">، {fa(item.badge)} مورد جدید</span>
          )}
        </span>
      </>
    );
    const className =
      'flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 py-1.5 outline-none focus-visible:[&>span:first-child]:ring-2 focus-visible:[&>span:first-child]:ring-ring';

    return (
      <li key={item.value} className="flex flex-1">
        {item.href ? (
          <Link
            href={item.href}
            aria-current={on ? 'page' : undefined}
            onClick={() => select(item.value)}
            className={className}
          >
            {content}
          </Link>
        ) : (
          <button
            type="button"
            aria-current={on ? 'page' : undefined}
            onClick={() => {
              select(item.value);
              item.onClick?.();
            }}
            className={className}
          >
            {content}
          </button>
        )}
      </li>
    );
  };

  return (
    <nav
      aria-label="ناوبری اصلی"
      className={cn(
        'z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur',
        position === 'fixed' ? 'fixed inset-x-0 bottom-0' : 'relative',
        className,
      )}
    >
      <ul className="mx-auto flex max-w-lg items-stretch px-1">
        {items.slice(0, action ? half : items.length).map(render)}
        {action && (
          <li className="flex flex-1 items-start justify-center">
            <button
              type="button"
              onClick={action.onClick}
              aria-label={action.label}
              title={action.label}
              className="-mt-5 flex size-14 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-overlay ring-4 ring-background transition-transform ease-motion active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <NavIcon icon={action.icon} className="size-6" />
            </button>
          </li>
        )}
        {action && items.slice(half).map(render)}
      </ul>
    </nav>
  );
}
