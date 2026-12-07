'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { openChatStream, type ChatStreamState } from '@/lib/chat-stream';
import { formatTicketDate } from '@/lib/tickets';
import type { AdminChatConversation, AdminChatList, ChatMessage } from '@/lib/types';
import { useSession } from '@/lib/use-session';
import { ArrowRight } from 'lucide-react';
import { faNumber } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { ChatMessage as ChatBubble, ChatThread } from '@/components/ui/chat-message';

export default function AdminChatPage() {
  const session = useSession();
  const [list, setList] = useState<AdminChatList | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminChatConversation | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userTyping, setUserTyping] = useState(false);
  const [streamState, setStreamState] = useState<ChatStreamState>('connecting');
  const selectedIdRef = useRef<string | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const loadList = useCallback(async () => {
    setList(await api.adminChatConversations(query || undefined));
  }, [query]);

  const showUserTyping = useCallback(() => {
    setUserTyping(true);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setUserTyping(false), 3000);
  }, []);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;

    void loadList().catch(() => setError('دریافت گفتگوها ناموفق بود.'));

    const queryId = new URLSearchParams(window.location.search).get('conversation');
    if (queryId) setSelectedId(queryId);

    const handle = openChatStream(
      '/admin/chat/stream',
      (event) => {
        if (event.type === 'message') {
          const message = event.payload as ChatMessage;
          if (event.conversationId === selectedIdRef.current) {
            setDetail((previous) => {
              if (!previous || previous.id !== event.conversationId) return previous;
              if (previous.messages.some((item) => item.id === message.id)) return previous;
              return { ...previous, messages: [...previous.messages, message] };
            });
            if (message.senderRole === 'USER' && event.conversationId) {
              void api.adminMarkChatRead(event.conversationId).catch(() => undefined);
            }
          }
          void loadList().catch(() => undefined);
          return;
        }
        if (event.type === 'typing') {
          const payload = event.payload as { role?: string };
          if (payload.role === 'USER' && event.conversationId === selectedIdRef.current) {
            showUserTyping();
          }
          return;
        }
        if (event.type === 'presence') {
          const payload = event.payload as { online?: boolean; userId?: string };
          if (typeof payload.online === 'boolean') {
            const online = payload.online;
            setList((previous) =>
              previous
                ? {
                    ...previous,
                    items: previous.items.map((item) =>
                      item.user.id === payload.userId ? { ...item, online } : item,
                    ),
                  }
                : previous,
            );
            setDetail((previous) =>
              previous && previous.user.id === payload.userId ? { ...previous, online } : previous,
            );
          }
          return;
        }
        if (event.type === 'read') {
          const payload = event.payload as { role?: string; readAt?: string };
          if (payload.role === 'USER' && payload.readAt) {
            const readAt = payload.readAt;
            setDetail((previous) =>
              previous && previous.id === event.conversationId
                ? { ...previous, userLastReadAt: readAt }
                : previous,
            );
          }
          return;
        }
        if (event.type === 'status') {
          const payload = event.payload as { status?: 'OPEN' | 'CLOSED'; closedAt?: string | null };
          if (payload.status) {
            setDetail((previous) =>
              previous && previous.id === event.conversationId
                ? { ...previous, status: payload.status!, closedAt: payload.closedAt ?? null }
                : previous,
            );
            void loadList().catch(() => undefined);
          }
        }
      },
      setStreamState,
    );

    return () => {
      handle.close();
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    };
  }, [session, loadList, showUserTyping]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setDetail(null);
    api
      .adminChatConversation(selectedId)
      .then((loaded) => {
        if (cancelled) return;
        setDetail(loaded);
        void api.adminMarkChatRead(selectedId).catch(() => undefined);
        void api
          .adminChatConversations(query || undefined)
          .then((refreshed) => {
            if (!cancelled) setList(refreshed);
          })
          .catch(() => undefined);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(loadError instanceof ApiError ? loadError.message : 'دریافت گفتگو ناموفق بود.');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, query]);

  function handleInput(value: string) {
    setInput(value);
    if (!selectedId || !value.trim()) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current > 2000) {
      lastTypingSentRef.current = now;
      void api.adminChatTyping(selectedId).catch(() => undefined);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!selectedId || !text || sending) return;
    setSending(true);
    setError(null);
    try {
      const message = await api.adminSendChatMessage(selectedId, text);
      setInput('');
      setDetail((previous) => {
        if (!previous) return previous;
        if (previous.messages.some((item) => item.id === message.id)) return previous;
        return { ...previous, messages: [...previous.messages, message] };
      });
      void loadList().catch(() => undefined);
    } catch (sendError) {
      setError(sendError instanceof ApiError ? sendError.message : 'ارسال پیام ناموفق بود.');
    } finally {
      setSending(false);
    }
  }

  async function closeConversation() {
    if (!selectedId || closing) return;
    setClosing(true);
    setError(null);
    try {
      const result = await api.adminCloseChatConversation(selectedId);
      setDetail((previous) =>
        previous ? { ...previous, status: 'CLOSED', closedAt: result.closedAt } : previous,
      );
      void loadList().catch(() => undefined);
    } catch (closeError) {
      setError(closeError instanceof ApiError ? closeError.message : 'بستن گفتگو ناموفق بود.');
    } finally {
      setClosing(false);
    }
  }

  if (session.status === 'loading') {
    return (
      <div className="card-surface grid min-h-48 place-items-center p-8 text-sm text-muted-foreground">
        در حال بارگذاری…
      </div>
    );
  }

  if (session.status === 'error') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">برای مدیریت گفتگوها وارد شوید</h1>
        <p className="text-sm text-muted-foreground">{session.message}</p>
        <Link
          href="/auth"
          className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
        >
          ورود به حساب
        </Link>
      </div>
    );
  }

  if (session.user.role !== 'ADMIN') {
    return (
      <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">دسترسی مدیر لازم است</h1>
        <p className="text-sm text-muted-foreground">
          این بخش فقط برای مدیران پلتفرم در دسترس است.
        </p>
        <Link
          href="/dashboard"
          className="focus-ring inline-flex rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground"
        >
          بازگشت به داشبورد
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold">گفتگوی زنده</h1>
            <p className="text-sm text-muted-foreground">
              چت بلادرنگ با کاربران. برای پیگیری رسمی از سیستم تیکت استفاده کنید.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-secondary px-3 py-1">
              {list?.online ? 'شما آنلاین هستید' : 'پشتیبانی آفلاین'}
            </span>
            <span className="rounded-full bg-warning/10 px-3 py-1 text-warning">
              {list?.waiting ?? 0} گفتگوی منتظر
            </span>
            <span className="rounded-full bg-secondary px-3 py-1">
              {streamState === 'open'
                ? 'متصل'
                : streamState === 'connecting'
                  ? 'در حال اتصال…'
                  : 'قطع'}
            </span>
          </div>
        </div>
      </header>

      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-2">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setQuery(search.trim());
            }}
            className="flex items-center gap-1"
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="جستجوی کاربر"
              className="focus-ring w-full rounded-full border border-border bg-card px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="focus-ring rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              جستجو
            </button>
          </form>

          {list === null ? (
            <div className="card-surface grid min-h-32 place-items-center p-6 text-sm text-muted-foreground">
              در حال دریافت گفتگوها…
            </div>
          ) : list.items.length === 0 ? (
            <div className="card-surface px-5 py-10 text-center text-sm text-muted-foreground">
              گفتگویی وجود ندارد.
            </div>
          ) : (
            <ul className="space-y-2">
              {list.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full space-y-1.5 rounded-2xl border p-4 text-end transition ${
                      selectedId === item.id
                        ? 'border-brand/40 bg-brand/10 '
                        : 'border-border bg-card hover:border-brand/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            item.online ? 'bg-success' : 'bg-muted-foreground/40'
                          }`}
                        />
                        <span className="truncate text-sm font-bold">
                          {item.user.displayName ?? item.user.phone ?? item.user.email ?? 'کاربر'}
                        </span>
                      </span>
                      {item.unreadCount > 0 ? (
                        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-brand-foreground">
                          {faNumber(item.unreadCount)}
                        </span>
                      ) : null}
                    </div>
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {item.lastMessage?.body ?? item.lastMessagePreview ?? 'بدون پیام'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatTicketDate(item.lastMessageAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="min-w-0">
          {!selectedId ? (
            <div className="card-surface grid min-h-64 place-items-center p-8 text-center text-sm text-muted-foreground">
              یک گفتگو را از فهرست انتخاب کنید.
            </div>
          ) : !detail ? (
            <div className="card-surface grid min-h-64 place-items-center p-8 text-sm text-muted-foreground">
              در حال دریافت گفتگو…
            </div>
          ) : (
            <div className="card-surface flex min-h-64 flex-col">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      detail.online ? 'bg-success' : 'bg-muted-foreground/40'
                    }`}
                  />
                  <div>
                    <h2 className="text-sm font-bold">{detail.user.displayName ?? 'کاربر'}</h2>
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {detail.user.phone ?? detail.user.email ?? '—'}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">
                  {detail.online ? 'آنلاین' : 'آفلاین'}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      detail.status === 'CLOSED'
                        ? 'bg-destructive/10 text-destructive'
                        : 'bg-success/10 text-success'
                    }`}
                  >
                    {detail.status === 'CLOSED' ? 'بسته‌شده' : 'باز'}
                  </span>
                  {detail.status === 'OPEN' ? (
                    <button
                      type="button"
                      onClick={closeConversation}
                      disabled={closing}
                      className="focus-ring rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
                    >
                      {closing ? 'در حال بستن…' : 'بستن گفتگو'}
                    </button>
                  ) : null}
                </div>
              </header>

              <ChatThread className="flex-1 p-4">
                {detail.messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    هنوز پیامی رد و بدل نشده است.
                  </p>
                ) : (
                  detail.messages.map((message) => (
                    <ChatBubble
                      key={message.id}
                      role={message.senderRole === 'ADMIN' ? 'user' : 'assistant'}
                      name={
                        message.senderRole === 'ADMIN'
                          ? 'پشتیبانی'
                          : message.senderRole === 'SYSTEM'
                            ? 'سیستم'
                            : (detail.user.displayName ?? 'کاربر')
                      }
                      time={new Date(message.createdAt)}
                    >
                      {message.body}
                    </ChatBubble>
                  ))
                )}
                {userTyping ? (
                  <div className="w-fit rounded-2xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
                    کاربر در حال نوشتن…
                  </div>
                ) : null}
              </ChatThread>

              {detail.status === 'CLOSED' ? (
                <div className="border-t border-border p-3">
                  <Alert variant="warning" title="این گفتگو بسته شده است">
                    کاربر برای درخواست جدید یک گفتگوی تازه باز می‌کند و این گفتگو در آرشیو او باقی
                    می‌ماند.
                  </Alert>
                </div>
              ) : (
                <form onSubmit={send} className="flex items-end gap-2 border-t border-border p-3">
                  <textarea
                    value={input}
                    onChange={(event) => handleInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={1}
                    maxLength={2000}
                    placeholder="پاسخ خود را بنویسید…"
                    className="focus-ring max-h-24 min-h-9 flex-1 resize-none rounded-control border-line border-border bg-card px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="focus-ring rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                  >
                    {sending ? '…' : 'ارسال'}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
