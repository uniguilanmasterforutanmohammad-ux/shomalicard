import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  CreditCard,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  ReceiptText,
  RefreshCw,
  Rocket,
  Star,
  Ticket,
  UserCog,
  Wallet,
} from 'lucide-react';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

type AdminLink = {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
};

const groups: { title: string; description: string; items: AdminLink[] }[] = [
  {
    title: 'محتوا و کاربران',
    description: 'بررسی کسب‌وکارها، مدیریت حساب‌ها و نظرات کاربران.',
    items: [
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
        description: 'پروفایل کامل هر حساب: کسب‌وکارها، اشتراک، پرداخت‌ها و فعالیت.',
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
        description: 'افزودن، ویرایش و فعال یا غیرفعال کردن فیلترهای دایرکتوری.',
      },
    ],
  },
  {
    title: 'پشتیبانی',
    description: 'پاسخ به کاربران و پیگیری درخواست‌ها.',
    items: [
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
    ],
  },
  {
    title: 'مالی و اشتراک',
    description: 'طرح‌ها، پرداخت‌ها، فاکتورها و ابزارهای رشد.',
    items: [
      {
        href: '/admin/plans',
        icon: CreditCard,
        title: 'طرح‌ها و محدودیت‌ها',
        description: 'تعریف طرح‌های اشتراک، قابلیت‌ها و سقف استفاده.',
      },
      {
        href: '/admin/subscriptions',
        icon: CalendarClock,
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
      {
        href: '/admin/wallet',
        icon: Wallet,
        title: 'کیف پول کاربران',
        description: 'تعیین حداقل واریز و حداکثر موجودی، مشاهده موجودی و لاگ تراکنش‌ها.',
      },
    ],
  },
];

function Panel({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border p-5">
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="p-5">{children}</div>
      {footer && <div className="flex justify-start border-t border-border p-4">{footer}</div>}
    </Card>
  );
}

function LinkRow({ href, icon: Icon, title, description }: AdminLink) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-control px-2 py-3 transition-colors duration-(--motion) ease-motion hover:bg-accent/60"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-control bg-brand/10 text-brand">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs leading-6 text-muted-foreground">{description}</span>
      </span>
      <ArrowLeft
        className="size-4 shrink-0 text-muted-foreground transition-transform duration-(--motion) ease-motion group-hover:-translate-x-1"
        aria-hidden
      />
    </Link>
  );
}

export default function AdminHomePage() {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl font-bold">پنل مدیریت</h1>
          <p className="text-sm text-muted-foreground">
            مدیریت کسب‌وکارها، کاربران، پشتیبانی و امور مالی پلتفرم.
          </p>
        </div>
        <Link href="/dashboard" className={buttonClasses('outline', 'sm')}>
          <ArrowRight className="size-4" aria-hidden />
          داشبورد
        </Link>
      </header>

      <div id="sections" className="space-y-6 scroll-mt-24">
        {groups.map((group) => (
          <Panel key={group.title} title={group.title} description={group.description}>
            <div className="divide-y divide-border">
              {group.items.map((item) => (
                <LinkRow key={item.href} {...item} />
              ))}
            </div>
          </Panel>
        ))}

        <Panel
          title="میان‌برها"
          description="دسترسی سریع به بخش‌های پرکاربرد بیرون از پنل."
          footer={
            <div className="flex flex-wrap gap-2">
              <Link href="/dashboard" className={buttonClasses('outline', 'sm')}>
                <LayoutDashboard className="size-4" aria-hidden />
                داشبورد
              </Link>
              <Link href="/" className={buttonClasses('outline', 'sm')}>
                <ExternalLink className="size-4" aria-hidden />
                مشاهده سایت
              </Link>
              <Link href="/support" className={buttonClasses('outline', 'sm')}>
                <LifeBuoy className="size-4" aria-hidden />
                پشتیبانی
              </Link>
            </div>
          }
        >
          <p className="text-sm leading-7 text-muted-foreground">
            برای مدیریت روزمره از نوار کناری در دسکتاپ و نوار پایین در موبایل و تبلت استفاده کنید.
            بخش‌های بیشتر هم از همین صفحه در دسترس هستند.
          </p>
        </Panel>
      </div>
    </div>
  );
}
