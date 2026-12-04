import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Card } from '@/components/ui/card';
import { GridBackground } from '@/components/ui/grid-background';
import { SocialLinks, type SocialLink } from '@/components/ui/social-links';
import { SITE_NAME } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'تماس با ما',
  description: `راه‌های ارتباط با ${SITE_NAME} — تلفن، ایمیل و شبکه‌های اجتماعی.`,
  alternates: { canonical: '/contact' },
};

const links: SocialLink[] = [
  { network: 'phone', href: 'tel:+989000000000', handle: '۰۹۰۰ ۰۰۰ ۰۰۰۰', label: 'تلفن پشتیبانی' },
  {
    network: 'email',
    href: 'mailto:hello@shomalicard.ir',
    handle: 'hello@shomalicard.ir',
    label: 'ایمیل',
  },
  { network: 'telegram', href: 'https://t.me/shomalicard', handle: '@shomalicard' },
  { network: 'instagram', href: 'https://instagram.com/shomalicard', handle: '@shomalicard' },
  { network: 'whatsapp', href: 'https://wa.me/989000000000', handle: '۰۹۰۰ ۰۰۰ ۰۰۰۰' },
  { network: 'website', href: 'https://shomalicard.ir', handle: 'shomalicard.ir' },
];

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <main className="relative overflow-hidden">
        <GridBackground />
        <div className="relative mx-auto w-full max-w-2xl px-4 py-12">
          <div className="text-center">
            <h1 className="text-2xl font-extrabold">تماس با ما</h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">
              برای راهنمایی، پشتیبانی یا همکاری از هر کدام از راه‌های زیر با ما در ارتباط باشید.
            </p>
          </div>
          <Card className="mt-8 p-5">
            <SocialLinks links={links} variant="list" />
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
