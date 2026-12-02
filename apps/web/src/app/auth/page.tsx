import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = {
  title: 'ورود / ثبت‌نام',
  description: 'ورود یا ساخت حساب شمالی‌کارد با شماره موبایل یا ایمیل، بدون رمز عبور.',
  alternates: { canonical: '/auth' },
  robots: { index: false, follow: false },
};

export default function AuthPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-6xl items-center justify-center px-4 py-10 sm:py-16">
        <AuthForm />
      </main>
      <SiteFooter />
    </>
  );
}
