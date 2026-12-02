import Link from 'next/link';
import { Compass, Home, Search } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export const metadata = {
  title: 'صفحه پیدا نشد',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl px-4 py-16">
        <Card className="w-full space-y-4 p-8 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-brand/10 text-brand">
            <Compass className="size-6" aria-hidden />
          </span>
          <h1 className="text-2xl font-bold">این صفحه پیدا نشد</h1>
          <p className="text-sm leading-7 text-muted-foreground">
            نشانی وارد‌شده وجود ندارد یا کسب‌وکار موردنظر هنوز منتشر نشده است. از دایرکتوری
            کسب‌وکارها استفاده کنید یا به صفحه‌ی اصلی برگردید.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link href="/directory/business-cards" className={buttonClasses('default', 'md')}>
              <Search className="size-4" aria-hidden />
              جستجوی کسب‌وکارها
            </Link>
            <Link href="/" className={buttonClasses('outline', 'md')}>
              <Home className="size-4" aria-hidden />
              صفحه اصلی
            </Link>
          </div>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
