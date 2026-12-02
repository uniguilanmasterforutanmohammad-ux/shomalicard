'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HeaderAuth } from './header-auth';
import { Logo } from './logo';
import { NotificationBell } from './notification-bell';
import { ThemeToggle } from './theme-toggle';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/directory/business-cards', label: 'کارت ویزیت‌ها' },
  { href: '/directory/biolinks', label: 'بیولینک‌ها' },
  { href: '/dashboard', label: 'داشبورد' },
  { href: '/support', label: 'پشتیبانی' },
  { href: '/chat', label: 'چت زنده' },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4">
        <Logo />
        <nav
          className="hidden items-center gap-1 text-sm text-muted-foreground sm:flex"
          aria-label="ناوبری اصلی"
        >
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-control px-3 py-2 transition-colors duration-(--motion) ease-motion hover:bg-accent hover:text-foreground',
                  active && 'bg-secondary text-foreground',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <NotificationBell />
          <HeaderAuth />
        </div>
      </div>
      <nav
        className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 text-sm text-muted-foreground sm:hidden"
        aria-label="ناوبری موبایل"
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="shrink-0 rounded-control px-3 py-2 transition-colors hover:bg-accent hover:text-foreground"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
