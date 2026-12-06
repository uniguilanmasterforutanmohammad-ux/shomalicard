'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SidebarDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** برچسب منو برای screen reader و عنوان پیش‌فرض هدر. */
  label: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * نسخه‌ی کشویی نوار کناری برای موبایل و تبلت. از لبه‌ی شروع (راست در RTL)
 * باز می‌شود و با Escape، کلیک روی پس‌زمینه یا دکمه‌ی بستن بسته می‌شود.
 */
export function SidebarDrawer({
  open,
  onOpenChange,
  label,
  header,
  footer,
  children,
  className,
}: SidebarDrawerProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const restoreFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    panel?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenChange(false);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusables = panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      restoreFocusRef.current?.focus();
    };
  }, [open, onOpenChange]);

  return (
    <div
      className={cn('fixed inset-0 z-50 xl:hidden', !open && 'pointer-events-none')}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        className={cn(
          'absolute inset-0 bg-foreground/40 transition-opacity duration-(--motion)',
          open ? 'opacity-100' : 'opacity-0',
        )}
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          'absolute inset-y-0 start-0 flex w-[85%] max-w-xs flex-col border-e border-border bg-background shadow-overlay outline-none transition-transform duration-(--motion) ease-motion',
          open ? 'translate-x-0' : 'translate-x-full',
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          {header ?? <span className="text-sm font-semibold">{label}</span>}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="بستن منو"
            className="flex size-9 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label={label}>
          {children}
        </nav>
        {footer && <div className="border-t border-border p-3">{footer}</div>}
      </div>
    </div>
  );
}
