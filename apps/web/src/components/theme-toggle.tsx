'use client';

import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme === 'dark';
  const label = mounted ? (isDark ? 'روشن کردن تم' : 'تاریک کردن تم') : 'تغییر تم';
  const title = mounted ? (isDark ? 'تم روشن' : 'تم تاریک') : 'تغییر تم';

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={label}
      title={title}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      {!mounted ? (
        <span className="size-4" />
      ) : isDark ? (
        <Sun className="size-4" aria-hidden />
      ) : (
        <Moon className="size-4" aria-hidden />
      )}
    </Button>
  );
}
