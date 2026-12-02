'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { dayBucket, fa, timeAgo } from '@/lib/persian';

export interface InboxNotification {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  date: Date;
  read?: boolean;
  href?: string;
  icon?: ComponentType<{ className?: string }>;
}

interface Props {
  items: InboxNotification[];
  unreadCount: number;
  loading?: boolean;
  error?: string | null;
  onRead?: (id: string) => void;
  onReadAll?: () => void;
  onNavigate?: (href: string) => void;
  className?: string;
}

const GROUPS = ['امروز', 'دیروز', 'قدیمی‌تر'] as const;

export function NotificationInbox({
  items,
  unreadCount,
  loading,
  error,
  onRead,
  onReadAll,
  onNavigate,
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const list = tab === 'all' ? items : items.filter((item) => !item.read);
  const groups = GROUPS.map(
    (group) => [group, list.filter((item) => dayBucket(item.date) === group)] as const,
  ).filter(([, groupItems]) => groupItems.length > 0);

  return (
    <div ref={containerRef} className={className ? `relative ${className}` : 'relative'}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="اعلان‌ها"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="focus-ring relative grid size-11 place-items-center rounded-control border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Bell className="size-4" aria-hidden />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -end-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-brand-foreground">
            {unreadCount > 99 ? '۹۹+' : fa(unreadCount)}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="صندوق اعلان"
          className="absolute start-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-popover shadow-overlay"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
              {(['all', 'unread'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTab(value)}
                  className={`cursor-pointer rounded px-2 py-1 transition-colors ${
                    tab === value ? 'bg-card font-semibold' : 'text-muted-foreground'
                  }`}
                >
                  {value === 'all' ? 'همه' : `نخوانده (${fa(unreadCount)})`}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onReadAll}
              disabled={unreadCount === 0}
              className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground transition hover:text-foreground disabled:cursor-default disabled:opacity-40"
            >
              <CheckCheck className="size-3.5" aria-hidden />
              خواندن همه
            </button>
          </div>

          {error ? <p className="px-3 py-2 text-xs text-destructive">{error}</p> : null}

          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="p-6 text-center text-xs text-muted-foreground">در حال بارگذاری…</p>
            ) : groups.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                {tab === 'unread' ? 'اعلان خوانده‌نشده‌ای نیست.' : 'اعلانی نیست.'}
              </p>
            ) : (
              groups.map(([group, groupItems]) => (
                <div key={group}>
                  <p className="px-3 pb-1 pt-2 text-xs text-muted-foreground">{group}</p>
                  {groupItems.map((item) => {
                    const Icon = item.icon ?? Bell;
                    return (
                      <a
                        key={item.id}
                        href={item.href ?? '#'}
                        onClick={(event) => {
                          event.preventDefault();
                          onRead?.(item.id);
                          if (item.href) {
                            setOpen(false);
                            onNavigate?.(item.href);
                          }
                        }}
                        className={`flex gap-3 px-3 py-2.5 transition-colors hover:bg-secondary ${
                          item.read ? '' : 'bg-brand/10'
                        }`}
                      >
                        <span className="relative mt-0.5">
                          <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                            <Icon className="size-4" />
                          </span>
                          {item.read ? null : (
                            <span className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-brand" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium leading-5">{item.title}</span>
                          {item.description ? (
                            <span className="block truncate text-xs text-muted-foreground">
                              {item.description}
                            </span>
                          ) : null}
                          <span className="block text-xs text-muted-foreground">
                            {timeAgo(item.date)}
                          </span>
                        </span>
                      </a>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
