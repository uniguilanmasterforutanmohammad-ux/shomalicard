import type { LucideIcon } from 'lucide-react';
import {
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  MessageSquare,
  PlusCircle,
  ReceiptText,
  ShieldCheck,
  Store,
  UserRound,
  Wallet,
} from 'lucide-react';

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

/** همه‌ی بخش‌های داشبورد کاربر؛ منبع مشترک سایدبار، drawer و منوی سایت. */
export const dashboardWorkspaceItems: NavItem[] = [
  { href: '/dashboard', label: 'خانه', icon: LayoutDashboard },
  { href: '/dashboard/businesses/new', label: 'کسب‌وکار جدید', icon: PlusCircle },
  { href: '/dashboard/subscription', label: 'طرح و اشتراک', icon: CreditCard },
  { href: '/dashboard/wallet', label: 'کیف پول', icon: Wallet },
  { href: '/dashboard/invoices', label: 'فاکتورها', icon: ReceiptText },
  { href: '/dashboard/verifications', label: 'احراز هویت', icon: ShieldCheck },
  { href: '/dashboard/profile', label: 'پروفایل', icon: UserRound },
];

export const supportItems: NavItem[] = [
  { href: '/support', label: 'پشتیبانی', icon: LifeBuoy },
  { href: '/chat', label: 'چت زنده', icon: MessageSquare },
];

export const directoryItems: NavItem[] = [
  { href: '/directory/business-cards', label: 'کارت ویزیت‌ها', icon: Store },
  { href: '/directory/biolinks', label: 'بیولینک‌ها', icon: Link2 },
];

export const dashboardNavGroups: NavGroup[] = [
  { title: 'فضای کاری', items: dashboardWorkspaceItems },
  { title: 'پشتیبانی', items: supportItems },
];

/** منوی کشویی سایت: همه‌ی بخش‌های داشبورد به‌همراه پشتیبانی و مرور سایت. */
export const siteMenuGroups: NavGroup[] = [
  { title: 'داشبورد', items: dashboardWorkspaceItems },
  { title: 'پشتیبانی', items: supportItems },
  { title: 'سایت', items: directoryItems },
];

/** مسیرهایی که فقط با تطابق دقیق فعال می‌شوند تا زیرصفحه‌ها آن‌ها را فعال نکنند. */
const exactRoutes = new Set(['/dashboard', '/admin']);

/** آیا مسیر فعلی با لینک آیتم منو مطابقت دارد؟ */
export function isActivePath(pathname: string, href: string): boolean {
  if (exactRoutes.has(href)) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
