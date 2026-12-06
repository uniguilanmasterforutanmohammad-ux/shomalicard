'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HeaderAuth } from './header-auth';
import { Logo } from './logo';
import { NotificationBell } from './notification-bell';
import { ThemeToggle } from './theme-toggle';
import { MenuButton } from '@/components/ui/menu-button';
import { SidebarNav } from '@/components/ui/nav-list';
import { SidebarDrawer } from '@/components/ui/sidebar-drawer';
import { isActivePath, siteMenuGroups } from '@/lib/nav';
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
            <MenuButton
              onClick={() => setMenuOpen(true)}
              expanded={menuOpen}
              className="xl:hidden"
            />
            <Logo />
          </div>
          <nav
            className="hidden items-center gap-1 text-sm text-muted-foreground xl:flex"
            aria-label="ناوبری اصلی"
          >
            {navItems.map((item) => {
              const active = isActivePath(pathname, item.href);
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
        <SidebarNav groups={siteMenuGroups} pathname={pathname} />
      </SidebarDrawer>
    </>
  );
}
