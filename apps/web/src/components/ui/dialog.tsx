'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** alertdialog مانع بسته‌شدن با کلیک بیرون می‌شود. */
  role?: 'dialog' | 'alertdialog';
  className?: string;
}

/**
 * پنجره (مودال). با Escape و کلیک روی پس‌زمینه بسته می‌شود، اسکرول صفحه را قفل
 * می‌کند، فوکوس را داخل می‌برد و پس از بستن به عنصر قبلی برمی‌گرداند.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  role = 'dialog',
  className,
}: DialogProps) {
  const panel = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const descId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current
      ?.querySelector<HTMLElement>('[data-autofocus], button, input, textarea, select, a[href]')
      ?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-overlay p-4 backdrop-blur-sm sm:items-center"
      onClick={() => role === 'dialog' && onOpenChange(false)}
    >
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descId : undefined}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          'max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-surface border-line border-border bg-popover p-5 text-popover-foreground shadow-overlay',
          'animate-fade-up',
          className,
        )}
      >
        {(title || role === 'dialog') && (
          <div className="flex items-start justify-between gap-4">
            <div>
              {title && (
                <h2 id={titleId} className="text-base font-semibold">
                  {title}
                </h2>
              )}
              {description && (
                <p id={descId} className="mt-1 text-sm text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
            {role === 'dialog' && (
              <button
                type="button"
                aria-label="بستن"
                onClick={() => onOpenChange(false)}
                className="-me-1 -mt-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>
        )}
        {children && <div className="mt-4">{children}</div>}
        {footer && (
          <div className="mt-5 flex flex-row-reverse justify-start gap-2 sm:flex-row">{footer}</div>
        )}
      </div>
    </div>
  );
}
