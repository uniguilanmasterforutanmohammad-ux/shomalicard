import Link from 'next/link';
import { APP_VERSION } from '@/lib/version';

const links = [
  { href: '/directory/business-cards', label: 'کارت ویزیت‌ها' },
  { href: '/directory/biolinks', label: 'بیولینک‌ها' },
  { href: '/support', label: 'پشتیبانی' },
  { href: '/chat', label: 'چت زنده' },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="flex flex-wrap items-center gap-2">
          <span>شمالی‌کارد — معرفی و تبلیغ کسب‌وکارها</span>
          <span className="text-xs text-muted-foreground" dir="ltr">
            v{APP_VERSION}
          </span>
        </p>
        <nav className="flex flex-wrap gap-x-4 gap-y-2" aria-label="پیوندهای پابرگ">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
