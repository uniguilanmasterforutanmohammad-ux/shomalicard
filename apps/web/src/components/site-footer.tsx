import Link from 'next/link';
import { Logo } from '@/components/logo';
import { GridBackground } from '@/components/ui/grid-background';
import { SocialLinks, type SocialLink } from '@/components/ui/social-links';
import { TrustBadges } from '@/components/ui/trust-badges';
import { APP_VERSION } from '@/lib/version';
import { faNumber } from '@/lib/utils';

const links = [
  { href: '/directory/business-cards', label: 'کارت ویزیت‌ها' },
  { href: '/directory/biolinks', label: 'بیولینک‌ها' },
  { href: '/contact', label: 'تماس با ما' },
  { href: '/support', label: 'پشتیبانی' },
  { href: '/chat', label: 'چت زنده' },
];

const social: SocialLink[] = [
  { network: 'telegram', href: 'https://t.me/shomalicard', handle: '@shomalicard' },
  { network: 'instagram', href: 'https://instagram.com/shomalicard', handle: '@shomalicard' },
  { network: 'whatsapp', href: 'https://wa.me/989000000000', handle: '۰۹۰۰…' },
  { network: 'email', href: 'mailto:hello@shomalicard.ir', handle: 'hello@shomalicard.ir' },
];

const seals = [
  { name: 'نماد اعتماد الکترونیکی', caption: 'مجوز کسب‌وکار اینترنتی' },
  { name: 'ساماندهی', caption: 'ثبت در سامانه ساماندهی' },
  { name: 'اتحادیه کشوری', caption: 'عضو اتحادیه کسب‌وکارهای مجازی' },
];

export function SiteFooter() {
  return (
    <footer className="relative mt-16 overflow-hidden border-t border-border">
      <GridBackground />
      <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-4 py-12 text-center">
        <div className="text-lg font-bold">
          <Logo />
        </div>
        <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">
          شمالی‌کارد — ساخت کارت ویزیت دیجیتال، بیولینک و صفحه اختصاصی کسب‌وکارهای شمال کشور.
        </p>
        <nav aria-label="پابرگ" className="mt-6">
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <SocialLinks links={social} className="mt-6 justify-center" />
        <TrustBadges seals={seals} className="mt-8 justify-center" />
        <p className="mt-8 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <span>© {faNumber(new Date().getFullYear())} شمالی‌کارد — همه حقوق محفوظ است.</span>
          <span dir="ltr">v{APP_VERSION}</span>
        </p>
      </div>
    </footer>
  );
}
