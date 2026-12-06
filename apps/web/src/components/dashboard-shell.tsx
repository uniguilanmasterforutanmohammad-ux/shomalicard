'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  ExternalLink,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  MessageSquare,
  PlusCircle,
  ReceiptText,
  ShieldCheck,
  UserRound,
  Wallet,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { BottomNav, type BottomNavItem } from '@/components/ui/bottom-nav';
import { Sidebar, SidebarGroup, SidebarItem } from '@/components/ui/sidebar';
import { SidebarDrawer } from '@/components/ui/sidebar-drawer';
import { useSession } from '@/lib/use-session';

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'فضای کاری',
    items: [
      { href: '/dashboard', label: 'خانه', icon: LayoutDashboard },
      { href: '/dashboard/businesses/new', label: 'کسب‌وکار جدید', icon: PlusCircle },
      { href: '/dashboard/subscription', label: 'طرح و اشتراک', icon: CreditCard },
      { href: '/dashboard/wallet', label: 'کیف پول', icon: Wallet },
      { href: '/dashboard/invoices', label: 'فاکتورها', icon: ReceiptText },
      { href: '/dashboard/verifications', label: 'احراز هویت', icon: ShieldCheck },
      { href: '/dashboard/profile', label: 'پروفایل', icon: UserRound },
    ],
  },
  {
    title: 'پشتیبانی',
    items: [
      { href: '/support', label: 'پشتیبانی', icon: LifeBuoy },
      { href: '/chat', label: 'چت زنده', icon: MessageSquare },
    ],
  },
];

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
  { value: 'site', label: 'سایت', icon: ExternalLink, href: '/' },
];

function isActive(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function DashboardNav({ pathname }: { pathname: string }) {
  return (
    <>
      {navGroups.map((group) => (
        <SidebarGroup key={group.title} title={group.title}>
          {group.items.map((item) => (
            <SidebarItem
              key={item.href}
              icon={item.icon}
              label={item.label}
              href={item.href}
              active={isActive(pathname, item.href)}
            />
          ))}
        </SidebarGroup>
      ))}
    </>
  );
}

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
  const activeBottom =
    bottomItems.find((item) => item.href && isActive(pathname, item.href))?.value ?? 'home';

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur xl:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="باز کردن منو"
              aria-expanded={menuOpen}
              className="flex size-9 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <Logo />
          </div>
          <ThemeToggle />
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-6xl gap-8 px-4 pt-6 xl:py-10">
        <Sidebar
          className="sticky top-6 hidden h-fit shrink-0 xl:flex"
          header={<Logo />}
          ariaLabel="ناوبری داشبورد"
          footer={<DashboardFooter isAdmin={isAdmin} />}
        >
          <DashboardNav pathname={pathname} />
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
        <DashboardNav pathname={pathname} />
      </SidebarDrawer>

      <BottomNav className="xl:hidden" items={bottomItems} value={activeBottom} labels="always" />
    </div>
  );
}
