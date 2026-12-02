import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'پشتیبانی',
  description: 'مرکز تیکت‌ها و گفتگوی زنده شمالی‌کارد.',
  robots: { index: false, follow: false },
};

export default function SupportLayout({ children }: { children: ReactNode }) {
  return children;
}
