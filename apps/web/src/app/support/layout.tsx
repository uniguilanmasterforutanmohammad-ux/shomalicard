import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = {
  title: 'پشتیبانی',
  description: 'مرکز تیکت‌ها و گفتگوی زنده شمالی‌کارد.',
  robots: { index: false, follow: false },
};

export default function SupportLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl px-4 py-8">{children}</main>
      <SiteFooter />
    </>
  );
}
