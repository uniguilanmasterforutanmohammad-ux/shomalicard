import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';
import { MenuButton } from '@/components/ui/menu-button';

/** نوار بالای شل‌های موبایل: دکمه‌ی منو، لوگو و اکشن‌ها. */
export function MobileTopBar({
  menuOpen,
  onOpenMenu,
  children,
}: {
  menuOpen: boolean;
  onOpenMenu: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur xl:hidden">
      <div className="flex h-14 items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-1">
          <MenuButton onClick={onOpenMenu} expanded={menuOpen} />
          <Logo />
        </div>
        {children ? <div className="flex items-center gap-2">{children}</div> : null}
      </div>
    </div>
  );
}
