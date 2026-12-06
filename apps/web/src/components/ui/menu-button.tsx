import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label="باز کردن منو"
      aria-expanded={expanded}
      className={cn('text-muted-foreground', className)}
    >
      <Menu aria-hidden="true" />
    </Button>
  );
}
