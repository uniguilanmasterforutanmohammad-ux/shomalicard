'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  CreditCard,
  Database,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  MessageSquare,
  ReceiptText,
  RefreshCw,
  Rocket,
  ScrollText,
  Star,
  ShieldCheck,
  Ticket,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { NotificationBell } from '@/components/notification-bell';
import { ThemeToggle } from '@/components/theme-toggle';
import { BottomNav, type BottomNavItem } from '@/components/ui/bottom-nav';
import { Sidebar, SidebarGroup, SidebarItem } from '@/components/ui/sidebar';
import { SidebarDrawer } from '@/components/ui/sidebar-drawer';

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'مدیریت',
    items: [
      { href: '/admin', label: 'خانه', icon: LayoutDashboard },
      { href: '/admin/businesses', label: 'کسب‌وکارها', icon: BriefcaseBusiness },
      { href: '/admin/users', label: 'کاربران', icon: UserCog },
      { href: '/admin/reviews', label: 'نظرات', icon: Star },
      { href: '/admin/catalog', label: 'شهرها و دسته‌بندی‌ها', icon: FolderTree },
      { href: '/admin/inquiries', label: 'استعلام‌ها', icon: ShieldCheck },
      { href: '/admin/inquiry-logs', label: 'لاگ استعلام‌ها', icon: ScrollText },
      { href: '/admin/logs', label: 'لاگ‌ها', icon: ScrollText },
      { href: '/admin/backup', label: 'بکاپ', icon: Database },
    ],
  },
  {
    title: 'پشتیبانی',
    items: [
      { href: '/admin/chat', label: 'چت زنده', icon: MessageSquare },
      { href: '/admin/tickets', label: 'تیکت‌ها', icon: Ticket },
    ],
  },
  {
    title: 'مالی و اشتراک',
    items: [
      { href: '/admin/plans', label: 'طرح‌ها', icon: CreditCard },
      { href: '/admin/subscriptions', label: 'اشتراک حساب‌ها', icon: CalendarClock },
      { href: '/admin/boosts', label: 'افزایش بازدید', icon: Rocket },
      { href: '/admin/payping', label: 'پی‌پینگ', icon: RefreshCw },
      { href: '/admin/invoices', label: 'فاکتورها', icon: ReceiptText },
      { href: '/admin/wallet', label: 'کیف پول', icon: Wallet },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminNav({ pathname }: { pathname: string }) {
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

function AdminFooter() {
  return (
    <div className="space-y-1">
      <div className="mb-2 flex items-center justify-between gap-2 px-2.5">
        <span className="text-xs text-muted-foreground">تم نمایش</span>
        <ThemeToggle />
      </div>
      <SidebarItem icon={ArrowRight} label="داشبورد" href="/dashboard" />
      <SidebarItem icon={ExternalLink} label="مشاهده سایت" href="/" />
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const bottomItems: BottomNavItem[] = [
    { value: 'home', label: 'خانه', icon: LayoutDashboard, href: '/admin' },
    {
      value: 'businesses',
      label: 'کسب‌وکارها',
      icon: BriefcaseBusiness,
      href: '/admin/businesses',
    },
    { value: 'users', label: 'کاربران', icon: Users, href: '/admin/users' },
    { value: 'tickets', label: 'تیکت‌ها', icon: Ticket, href: '/admin/tickets' },
    { value: 'all', label: 'همه بخش‌ها', icon: LayoutGrid, onClick: () => setMenuOpen(true) },
  ];
  const activeBottom =
    bottomItems.find((item) => item.value !== 'all' && item.href && isActive(pathname, item.href))
      ?.value ?? '';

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
          <div className="flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-6xl gap-8 px-4 pt-6 xl:py-10">
        <Sidebar
          className="sticky top-6 hidden h-fit shrink-0 xl:flex"
          header={<Logo />}
          footer={<AdminFooter />}
        >
          <AdminNav pathname={pathname} />
        </Sidebar>

        <main className="min-w-0 flex-1">
          <div className="mb-4 hidden items-center justify-end gap-2 xl:flex">
            <NotificationBell />
          </div>
          {children}
        </main>
      </div>

      <SidebarDrawer
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label="منوی مدیریت"
        header={<Logo />}
        footer={<AdminFooter />}
      >
        <AdminNav pathname={pathname} />
      </SidebarDrawer>

      <BottomNav className="xl:hidden" items={bottomItems} value={activeBottom} labels="always" />
    </div>
  );
}
