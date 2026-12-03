'use client';

import { usePathname } from 'next/navigation';
import { CreditCard, LayoutDashboard, LifeBuoy, Link2, MessageSquare } from 'lucide-react';
import { BottomNav, type BottomNavItem } from '@/components/ui/bottom-nav';

const items: BottomNavItem[] = [
  { value: 'cards', label: 'کارت ویزیت', icon: CreditCard, href: '/directory/business-cards' },
  { value: 'biolinks', label: 'بیولینک', icon: Link2, href: '/directory/biolinks' },
  { value: 'dashboard', label: 'داشبورد', icon: LayoutDashboard, href: '/dashboard' },
  { value: 'support', label: 'پشتیبانی', icon: LifeBuoy, href: '/support' },
  { value: 'chat', label: 'چت زنده', icon: MessageSquare, href: '/chat' },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** نوار پایین سایت در موبایل و تبلت؛ پنل مدیریت نوار خودش را دارد. */
export function SiteBottomNav() {
  const pathname = usePathname();

  if (pathname.startsWith('/admin')) return null;

  const active = items.find((item) => item.href && isActive(pathname, item.href))?.value ?? '';

  return <BottomNav className="xl:hidden" items={items} value={active} labels="always" />;
}
