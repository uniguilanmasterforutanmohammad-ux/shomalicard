import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CreditCard,
  FolderTree,
  MessageSquare,
  ReceiptText,
  RefreshCw,
  Rocket,
  Star,
  Ticket,
  UserCog,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/card';

const sections = [
  {
    href: '/admin/businesses',
    icon: BriefcaseBusiness,
    title: 'بررسی کسب‌وکارها',
    description: 'تأیید، رد یا تعلیق انتشار کسب‌وکار همراه با کارت ویزیت و بیولینک.',
  },
  {
    href: '/admin/users',
    icon: UserCog,
    title: 'مدیریت کاربران',
    description: 'پروفایل کامل هر حساب: کسب‌وکارها، اشتراک، پرداخت‌ها، فاکتورها، تیکت‌ها و فعالیت.',
  },
  {
    href: '/admin/chat',
    icon: MessageSquare,
    title: 'گفتگوی زنده',
    description: 'چت بلادرنگ با کاربران، پاسخ فوری و مشاهده وضعیت آنلاین.',
  },
  {
    href: '/admin/tickets',
    icon: Ticket,
    title: 'تیکت‌های پشتیبانی',
    description: 'پاسخ به کاربران، تغییر وضعیت و اولویت، و یادداشت‌های داخلی.',
  },
  {
    href: '/admin/reviews',
    icon: Star,
    title: 'مدیریت نظرات',
    description: 'تأیید، رد و انتشار نظرات کاربران.',
  },
  {
    href: '/admin/catalog',
    icon: FolderTree,
    title: 'شهرها و دسته‌بندی‌ها',
    description: 'افزودن، ویرایش و فعال/غیرفعال کردن فیلترهای دایرکتوری.',
  },
  {
    href: '/admin/plans',
    icon: CreditCard,
    title: 'طرح‌ها و محدودیت‌ها',
    description: 'تعریف طرح‌های اشتراک، قابلیت‌ها و سقف استفاده.',
  },
  {
    href: '/admin/subscriptions',
    icon: Users,
    title: 'اشتراک حساب‌ها',
    description: 'تخصیص طرح به حساب کاربری و مدیریت دوره اشتراک.',
  },
  {
    href: '/admin/boosts',
    icon: Rocket,
    title: 'افزایش بازدید',
    description: 'تعیین قیمت و مدت نردبان و صدر جایگاه.',
  },
  {
    href: '/admin/payping',
    icon: RefreshCw,
    title: 'همگام‌سازی پی‌پینگ',
    description: 'ساخت و ویرایش محصولات مالی پی‌پینگ و بررسی وضعیت درگاه پرداخت.',
  },
  {
    href: '/admin/invoices',
    icon: ReceiptText,
    title: 'فاکتورها',
    description: 'مشاهده فاکتورهای صادرشده، جست‌وجو و صدور فاکتور پرداخت‌های قدیمی.',
  },
];

export default function AdminHomePage() {
  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowRight className="size-4" aria-hidden />
          بازگشت به داشبورد
        </Link>
        <h1 className="text-2xl font-bold">پنل مدیریت</h1>
        <p className="text-sm text-muted-foreground">ابزارهای مدیریت محتوا و تنظیمات پلتفرم.</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.href} href={section.href} className="group">
              <Card className="h-full space-y-2 p-5 transition-colors duration-(--motion) ease-motion group-hover:border-brand/40">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-bold">
                    <span className="grid size-8 place-items-center rounded-control bg-brand/10 text-brand">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    {section.title}
                  </h2>
                  <ArrowLeft
                    className="size-4 text-brand transition-transform duration-(--motion) ease-motion group-hover:-translate-x-1"
                    aria-hidden
                  />
                </div>
                <p className="text-sm leading-6 text-muted-foreground">{section.description}</p>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
