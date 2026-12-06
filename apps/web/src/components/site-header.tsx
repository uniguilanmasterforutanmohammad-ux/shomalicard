'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { HeaderAuth } from './header-auth';
import { Logo } from './logo';
import { NotificationBell } from './notification-bell';
import { ThemeToggle } from './theme-toggle';
import { SidebarGroup, SidebarItem } from '@/components/ui/sidebar';
import { SidebarDrawer } from '@/components/ui/sidebar-drawer';
import { siteMenuGroups } from '@/lib/nav';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/directory/business-cards', label: 'لیست کسب و کارها' },
  { href: '/support', label: 'پشتیبانی' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="باز کردن منو"
              aria-expanded={menuOpen}
              className="flex size-9 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring xl:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <Logo />
          </div>
          <nav
            className="hidden items-center gap-1 text-sm text-muted-foreground xl:flex"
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
      </header>

      <SidebarDrawer open={menuOpen} onOpenChange={setMenuOpen} label="منوی سایت" header={<Logo />}>
        {siteMenuGroups.map((group) => (
          <SidebarGroup key={group.title} title={group.title}>
            {group.items.map((item) => (
              <SidebarItem
                key={item.href}
                icon={item.icon}
                label={item.label}
                href={item.href}
                active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
              />
            ))}
          </SidebarGroup>
        ))}
      </SidebarDrawer>
    </>
  );
}
