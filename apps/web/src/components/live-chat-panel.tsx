'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { openChatStream, type ChatStreamState } from '@/lib/chat-stream';
import type {
  ChatConversation,
  ChatConversationSummary,
  ChatMessage,
  ChatStatus,
} from '@/lib/types';
import { useSession } from '@/lib/use-session';
import { faNumber } from '@/lib/utils';
import { ChatMessage as ChatBubble, ChatThread } from '@/components/ui/chat-message';

interface LiveChatPanelProps {
  className?: string;
  heightClass?: string;
  showHeader?: boolean;
  showArchive?: boolean;
}

export function LiveChatPanel({
  className = '',
  heightClass = 'h-[360px]',
  showHeader = true,
  showArchive = false,
}: LiveChatPanelProps) {
  const session = useSession();
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [status, setStatus] = useState<ChatStatus | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adminTyping, setAdminTyping] = useState(false);
  const [streamState, setStreamState] = useState<ChatStreamState>('connecting');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archive, setArchive] = useState<ChatConversationSummary[] | null>(null);
  const [viewing, setViewing] = useState<ChatConversation | null>(null);
  const [startingNew, setStartingNew] = useState(false);
  const conversationIdRef = useRef<string | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);

  useEffect(() => {
    conversationIdRef.current = conversation?.id ?? null;
  }, [conversation?.id]);

  const showAdminTyping = useCallback(() => {
    setAdminTyping(true);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setAdminTyping(false), 3000);
  }, []);

  useEffect(() => {
    if (session.status !== 'ready') return;
    let cancelled = false;

    Promise.all([api.chatConversation(), api.chatStatus()])
      .then(([loaded, loadedStatus]) => {
        if (cancelled) return;
        setConversation(loaded);
        setStatus(loadedStatus);
        if (loaded.messages.some((message) => message.senderRole === 'ADMIN')) {
          void api.markChatRead().catch(() => undefined);
        }
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(loadError instanceof ApiError ? loadError.message : 'اتصال به گفتگو ناموفق بود.');
      });

    const handle = openChatStream(
      '/chat/stream',
      (event) => {
        if (event.type === 'message') {
          const message = event.payload as ChatMessage;
          if (event.conversationId !== conversationIdRef.current) return;
          setConversation((previous) => {
            if (!previous) return previous;
            if (previous.messages.some((item) => item.id === message.id)) return previous;
            return { ...previous, messages: [...previous.messages, message] };
          });
          if (message.senderRole === 'ADMIN') {
            setStatus((previous) => (previous ? { ...previous, unreadCount: 0 } : previous));
            void api.markChatRead().catch(() => undefined);
          }
          return;
        }
        if (event.type === 'typing') {
          const payload = event.payload as { role?: string };
          if (payload.role === 'ADMIN') showAdminTyping();
          return;
        }
        if (event.type === 'read') {
          const payload = event.payload as { role?: string; readAt?: string };
          if (payload.role === 'ADMIN' && payload.readAt) {
            const readAt = payload.readAt;
            setConversation((previous) =>
              previous ? { ...previous, adminLastReadAt: readAt } : previous,
            );
          }
          return;
        }
        if (event.type === 'presence') {
          const payload = event.payload as { online?: boolean };
          if (typeof payload.online === 'boolean') {
            const online = payload.online;
            setStatus((previous) => (previous ? { ...previous, online } : previous));
          }
          return;
        }
        if (event.type === 'status') {
          const payload = event.payload as { status?: 'OPEN' | 'CLOSED'; closedAt?: string | null };
          if (payload.status) {
            setConversation((previous) =>
              previous
                ? { ...previous, status: payload.status!, closedAt: payload.closedAt ?? null }
                : previous,
            );
          }
        }
      },
      setStreamState,
    );

    return () => {
      cancelled = true;
      handle.close();
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    };
  }, [session.status, showAdminTyping]);

  function handleInput(value: string) {
    setInput(value);
    const now = Date.now();
    if (value.trim() && now - lastTypingSentRef.current > 2000) {
      lastTypingSentRef.current = now;
      void api.chatTyping().catch(() => undefined);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const message = await api.sendChatMessage(text);
      setInput('');
      if (message.conversationId && message.conversationId !== conversationIdRef.current) {
        const fresh = await api.chatConversation();
        setConversation(fresh);
        setArchive(null);
      } else {
        setConversation((previous) => {
          if (!previous) return previous;
          if (previous.messages.some((item) => item.id === message.id)) return previous;
          return { ...previous, messages: [...previous.messages, message] };
        });
      }
    } catch (sendError) {
      setError(sendError instanceof ApiError ? sendError.message : 'ارسال پیام ناموفق بود.');
    } finally {
      setSending(false);
    }
  }

  async function openArchive() {
    setArchiveOpen(true);
    setViewing(null);
    setError(null);
    if (archive) return;
    try {
      const loaded = await api.chatConversations();
      setArchive(loaded.items);
    } catch (archiveError) {
      setError(
        archiveError instanceof ApiError ? archiveError.message : 'دریافت آرشیو ناموفق بود.',
      );
    }
  }

  async function openArchived(id: string) {
    setError(null);
    try {
      setViewing(await api.chatConversationById(id));
    } catch (archiveError) {
      setError(
        archiveError instanceof ApiError ? archiveError.message : 'دریافت گفتگو ناموفق بود.',
      );
    }
  }

  async function startNewConversation() {
    if (startingNew) return;
    setStartingNew(true);
    setError(null);
    try {
      const created = await api.chatConversation();
      setConversation(created);
      setViewing(null);
      setArchiveOpen(false);
      setArchive(null);
    } catch (startError) {
      setError(startError instanceof ApiError ? startError.message : 'شروع گفتگو ناموفق بود.');
    } finally {
      setStartingNew(false);
    }
  }

  if (session.status === 'loading') {
    return (
      <div
        className={`grid place-items-center text-sm text-muted-foreground ${heightClass} ${className}`}
      >
        در حال بررسی حساب…
      </div>
    );
  }

  if (session.status === 'error') {
    return (
      <div className={`grid place-items-center gap-3 p-6 text-center ${heightClass} ${className}`}>
        <p className="text-sm text-muted-foreground">برای گفتگوی زنده با پشتیبانی وارد شوید.</p>
        <Link
          href="/auth"
          className="focus-ring inline-flex rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
        >
          ورود / ثبت‌نام
        </Link>
      </div>
    );
  }

  const messages = conversation?.messages ?? [];
  const lastUserMessage = [...messages].reverse().find((item) => item.senderRole === 'USER');
  const seen =
    lastUserMessage && conversation?.adminLastReadAt
      ? new Date(conversation.adminLastReadAt).getTime() >=
        new Date(lastUserMessage.createdAt).getTime()
      : false;

  return (
    <div className={`relative flex flex-col ${heightClass} ${className}`}>
      {showHeader ? (
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${status?.online ? 'bg-success' : 'bg-muted-foreground/40'}`}
            />
            <span className="text-xs font-bold">
              {status?.online ? 'پشتیبانی آنلاین است' : 'پشتیبانی آفلاین است'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {showArchive ? (
              <button
                type="button"
                onClick={() => {
                  if (archiveOpen || viewing) {
                    setArchiveOpen(false);
                    setViewing(null);
                  } else {
                    void openArchive();
                  }
                }}
                className="focus-ring rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
              >
                {archiveOpen || viewing ? 'بازگشت به گفتگو' : 'گفتگوهای قبلی'}
              </button>
            ) : null}
            <span className="text-xs text-muted-foreground">
              {streamState === 'open'
                ? 'متصل'
                : streamState === 'connecting'
                  ? 'در حال اتصال…'
                  : 'قطع'}
            </span>
          </div>
        </div>
      ) : null}

      {archiveOpen || viewing ? (
        <div className="absolute inset-0 z-10 flex flex-col bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <p className="text-xs font-bold">{viewing ? 'گفتگوی آرشیو‌شده' : 'گفتگوهای قبلی'}</p>
            <button
              type="button"
              onClick={() => {
                if (viewing) {
                  setViewing(null);
                } else {
                  setArchiveOpen(false);
                }
              }}
              className="focus-ring rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
            >
              {viewing ? 'بازگشت به فهرست' : 'بستن'}
            </button>
          </div>
          {error ? <p className="px-3 py-1 text-xs text-destructive">{error}</p> : null}
          {viewing ? (
            <>
              <ChatThread className="flex-1 p-3">
                {viewing.messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    این گفتگو پیامی ندارد.
                  </p>
                ) : (
                  viewing.messages.map((message) => (
                    <ChatBubble
                      key={message.id}
                      role={message.senderRole === 'USER' ? 'user' : 'assistant'}
                      name={message.senderRole === 'ADMIN' ? 'پشتیبانی' : 'سیستم'}
                      time={new Date(message.createdAt)}
                    >
                      {message.body}
                    </ChatBubble>
                  ))
                )}
              </ChatThread>
              <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
                این گفتگو آرشیو شده و فقط قابل مشاهده است.
              </p>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-2">
              {archive === null ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  در حال دریافت گفتگوهای قبلی…
                </p>
              ) : archive.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  هنوز گفتگویی ثبت نشده است.
                </p>
              ) : (
                <ul className="space-y-2">
                  {archive.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void openArchived(item.id)}
                        className="w-full space-y-1 rounded-control border border-border bg-card p-3 text-start transition hover:border-brand/40"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">
                            {item.status === 'OPEN' ? 'گفتگوی باز' : 'گفتگوی بسته‌شده'}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {faNumber(item.messageCount)} پیام
                          </span>
                        </span>
                        <span className="line-clamp-1 block text-xs text-muted-foreground">
                          {item.lastMessage?.body ?? item.lastMessagePreview ?? 'بدون پیام'}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          {new Date(item.createdAt).toLocaleDateString('fa-IR')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : null}

      <ChatThread className="flex-1 p-3">
        {!conversation ? (
          <p className="py-8 text-center text-xs text-muted-foreground">در حال دریافت گفتگو…</p>
        ) : messages.length === 0 ? (
          <div className="space-y-1 py-8 text-center">
            <p className="text-sm font-bold">به پشتیبانی شمالی‌کارد خوش آمدید</p>
            <p className="text-xs text-muted-foreground">
              پیام خود را بنویسید؛ به‌صورت زنده پاسخ می‌دهیم.
            </p>
          </div>
        ) : (
          messages.map((message) => (
            <ChatBubble
              key={message.id}
              role={message.senderRole === 'USER' ? 'user' : 'assistant'}
              name={message.senderRole === 'ADMIN' ? 'پشتیبانی' : 'سیستم'}
              time={new Date(message.createdAt)}
            >
              {message.body}
            </ChatBubble>
          ))
        )}
        {adminTyping ? (
          <div className="w-fit rounded-2xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
            پشتیبانی در حال نوشتن…
          </div>
        ) : null}
      </ChatThread>

      {seen ? (
        <p className="px-3 pb-1 text-start text-xs text-muted-foreground">خوانده شد ✓</p>
      ) : null}
      {conversation?.status === 'CLOSED' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-1">
          <p className="text-xs text-warning">این گفتگو توسط پشتیبانی بسته شده است.</p>
          <button
            type="button"
            onClick={() => void startNewConversation()}
            disabled={startingNew}
            className="focus-ring rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
          >
            {startingNew ? 'در حال شروع…' : 'شروع گفتگوی جدید'}
          </button>
        </div>
      ) : null}
      {error ? <p className="px-3 pb-1 text-xs text-destructive">{error}</p> : null}

      {conversation?.status === 'CLOSED' ? null : (
        <form onSubmit={send} className="flex items-end gap-2 border-t border-border p-2">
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
            placeholder="پیام خود را بنویسید…"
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
  );
}
