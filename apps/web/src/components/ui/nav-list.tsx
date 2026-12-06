import { SidebarGroup, SidebarItem } from '@/components/ui/sidebar';
import { isActivePath, type NavGroup } from '@/lib/nav';

/** گروه‌های منو را به آیتم‌های سایدبار/drawer تبدیل می‌کند. */
export function SidebarNav({ groups, pathname }: { groups: NavGroup[]; pathname: string }) {
  return (
    <>
      {groups.map((group) => (
        <SidebarGroup key={group.title} title={group.title}>
          {group.items.map((item) => (
            <SidebarItem
              key={item.href}
              icon={item.icon}
              label={item.label}
              href={item.href}
              active={isActivePath(pathname, item.href)}
            />
          ))}
        </SidebarGroup>
      ))}
    </>
  );
}
