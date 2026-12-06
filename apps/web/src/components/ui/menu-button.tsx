import { Menu } from 'lucide-react';
import { cn } from '@/lib/utils';

/** دکمه‌ی همبرگری استاندارد برای باز کردن منوی کشویی در موبایل. */
export function MenuButton({
  onClick,
  expanded,
  className,
}: {
  onClick: () => void;
  expanded: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="باز کردن منو"
      aria-expanded={expanded}
      className={cn(
        'flex size-9 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
    >
      <Menu className="size-5" aria-hidden="true" />
    </button>
  );
}
