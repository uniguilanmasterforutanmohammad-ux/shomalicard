'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { NotificationItem, NotificationList } from '@/lib/types';
import { useSession } from '@/lib/use-session';
import { NotificationInbox, type InboxNotification } from './notification-inbox';

export function NotificationBell() {
  const session = useSession();
  const router = useRouter();
  const [data, setData] = useState<NotificationList | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await api.notifications();
      setData(result);
      setError(null);
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.status === 401) {
        setData(null);
        return;
      }
      setError('دریافت اعلان‌ها ناموفق بود.');
    }
  }, []);

  useEffect(() => {
    if (session.status !== 'ready') {
      setData(null);
      return;
    }
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [session.status, load]);

  if (session.status !== 'ready') return null;

  async function markRead(id: string) {
    const item = data?.items.find((entry) => entry.id === id);
    if (item && !item.read) {
      try {
        await api.markNotificationRead(id);
      } catch {
        // Navigation should continue even if marking as read fails.
      }
      void load();
    }
  }

  async function markAllRead() {
    try {
      await api.markAllNotificationsRead();
      await load();
    } catch {
      setError('علامت‌گذاری اعلان‌ها ناموفق بود.');
    }
  }

  const items: InboxNotification[] = (data?.items ?? []).map((item: NotificationItem) => ({
    id: item.id,
    title: item.title,
    description: item.body ?? undefined,
    date: new Date(item.createdAt),
    read: item.read,
    href: item.link ?? undefined,
  }));

  return (
    <NotificationInbox
      items={items}
      unreadCount={data?.unreadCount ?? 0}
      loading={!data && !error}
      error={error}
      onRead={(id) => void markRead(id)}
      onReadAll={() => void markAllRead()}
      onNavigate={(href) => router.push(href)}
    />
  );
}
