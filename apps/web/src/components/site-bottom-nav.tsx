'use client';

import { usePathname } from 'next/navigation';
import { CreditCard, LayoutDashboard, LifeBuoy, PlusCircle } from 'lucide-react';
import { BottomNav, type BottomNavItem } from '@/components/ui/bottom-nav';

const items: BottomNavItem[] = [
  { value: 'cards', label: 'کارت ویزیت', icon: CreditCard, href: '/directory/business-cards' },
  {
    value: 'new',
    label: 'کسب‌وکار جدید',
    icon: PlusCircle,
    href: '/dashboard/businesses/new',
  },
  { value: 'dashboard', label: 'داشبورد', icon: LayoutDashboard, href: '/dashboard' },
  { value: 'support', label: 'پشتیبانی', icon: LifeBuoy, href: '/support' },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** نوار پایین سایت در موبایل و تبلت؛ پنل مدیریت نوار خودش را دارد. */
export function SiteBottomNav() {
  const pathname = usePathname();

  // داشبورد و پنل مدیریت نوار پایین خودشان را دارند.
  if (pathname.startsWith('/admin') || pathname.startsWith('/dashboard')) return null;

  const active = items.find((item) => item.href && isActive(pathname, item.href))?.value ?? '';

  return <BottomNav className="xl:hidden" items={items} value={active} labels="always" />;
}
