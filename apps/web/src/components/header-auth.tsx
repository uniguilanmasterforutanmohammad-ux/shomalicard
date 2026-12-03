'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { api, setAccessToken } from '@/lib/api';
import { clearSession, useSession } from '@/lib/use-session';
import { Button, buttonClasses } from '@/components/ui/button';

export function HeaderAuth() {
  const session = useSession();
  const router = useRouter();

  if (session.status === 'loading') {
    return (
      <span className="h-10 w-24 animate-pulse-soft rounded-control bg-secondary" aria-hidden />
    );
  }

  if (session.status === 'error') {
    return (
      <Link href="/auth" className={buttonClasses('default', 'md')}>
        <UserRound className="size-4" aria-hidden />
        ورود / ثبت‌نام
      </Link>
    );
  }

  const { user } = session;
  const label = user.displayName ?? user.phone ?? user.email ?? 'حساب من';

  async function logout() {
    await api.logout().catch(() => undefined);
    setAccessToken(null);
    clearSession();
    router.push('/');
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1.5">
      {user.role === 'ADMIN' ? (
        <Link
          href="/admin"
          className={buttonClasses('outline', 'sm', 'hidden sm:inline-flex')}
          title="پنل مدیریت"
        >
          <ShieldCheck className="size-4" aria-hidden />
          مدیریت
        </Link>
      ) : null}
      <Link
        href="/dashboard"
        title={label}
        className={buttonClasses(
          'default',
          'sm',
          'max-w-32 truncate max-sm:size-10 max-sm:px-0 sm:max-w-40',
        )}
      >
        <UserRound className="size-4 sm:hidden" aria-hidden />
        <span className="hidden truncate sm:inline">{label}</span>
      </Link>
      <Button variant="ghost" size="icon" onClick={logout} aria-label="خروج از حساب" title="خروج">
        <LogOut className="size-4" aria-hidden />
      </Button>
    </div>
  );
}
