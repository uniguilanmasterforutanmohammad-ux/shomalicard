'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  ExternalLink,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  PlusCircle,
  ReceiptText,
  ShieldCheck,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { MobileTopBar } from '@/components/mobile-top-bar';
import { BottomNav, type BottomNavItem } from '@/components/ui/bottom-nav';
import { SidebarNav } from '@/components/ui/nav-list';
import { Sidebar, SidebarItem } from '@/components/ui/sidebar';
import { SidebarDrawer } from '@/components/ui/sidebar-drawer';
import { dashboardNavGroups, isActivePath } from '@/lib/nav';
import { useSession } from '@/lib/use-session';

function DashboardFooter({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="space-y-1">
      <div className="mb-2 flex items-center justify-between gap-2 px-2.5">
        <span className="text-xs text-muted-foreground">تم نمایش</span>
        <ThemeToggle />
      </div>
      <SidebarItem icon={ExternalLink} label="مشاهده سایت" href="/" />
      {isAdmin ? <SidebarItem icon={ShieldCheck} label="پنل مدیریت" href="/admin" /> : null}
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const session = useSession();
  const isAdmin = session.status === 'ready' && session.user.role === 'ADMIN';
  const [menuOpen, setMenuOpen] = useState(false);
  const bottomItems: BottomNavItem[] = [
    { value: 'home', label: 'خانه', icon: LayoutDashboard, href: '/dashboard' },
    {
      value: 'new',
      label: 'کسب‌وکار جدید',
      icon: PlusCircle,
      href: '/dashboard/businesses/new',
    },
    { value: 'invoices', label: 'فاکتورها', icon: ReceiptText, href: '/dashboard/invoices' },
    { value: 'support', label: 'پشتیبانی', icon: LifeBuoy, href: '/support' },
    { value: 'more', label: 'بیشتر', icon: Menu, onClick: () => setMenuOpen(true) },
  ];
  const activeBottom =
    bottomItems.find((item) => item.href && isActivePath(pathname, item.href))?.value ?? '';

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <MobileTopBar menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)}>
        <ThemeToggle />
      </MobileTopBar>

      <div className="mx-auto flex w-full max-w-6xl gap-8 px-4 pt-6 xl:py-10">
        <Sidebar
          className="sticky top-6 hidden h-fit shrink-0 xl:flex"
          header={<Logo />}
          ariaLabel="ناوبری داشبورد"
          footer={<DashboardFooter isAdmin={isAdmin} />}
        >
          <SidebarNav groups={dashboardNavGroups} pathname={pathname} />
        </Sidebar>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <SidebarDrawer
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label="منوی داشبورد"
        header={<Logo />}
        footer={<DashboardFooter isAdmin={isAdmin} />}
      >
        <SidebarNav groups={dashboardNavGroups} pathname={pathname} />
      </SidebarDrawer>

      <BottomNav className="xl:hidden" items={bottomItems} value={activeBottom} labels="always" />
    </div>
  );
}
