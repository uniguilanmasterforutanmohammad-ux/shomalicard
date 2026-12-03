'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { openChatStream, type ChatStreamState } from '@/lib/chat-stream';
import type { ChatConversation, ChatMessage, ChatStatus } from '@/lib/types';
import { useSession } from '@/lib/use-session';
import { ChatMessage as ChatBubble, ChatThread } from '@/components/ui/chat-message';

interface LiveChatPanelProps {
  className?: string;
  heightClass?: string;
  showHeader?: boolean;
}

export function LiveChatPanel({
  className = '',
  heightClass = 'h-[360px]',
  showHeader = true,
}: LiveChatPanelProps) {
  const session = useSession();
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [status, setStatus] = useState<ChatStatus | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adminTyping, setAdminTyping] = useState(false);
  const [streamState, setStreamState] = useState<ChatStreamState>('connecting');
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
      setConversation((previous) => {
        if (!previous) return previous;
        if (previous.messages.some((item) => item.id === message.id)) return previous;
        return { ...previous, messages: [...previous.messages, message] };
      });
    } catch (sendError) {
      setError(sendError instanceof ApiError ? sendError.message : 'ارسال پیام ناموفق بود.');
    } finally {
      setSending(false);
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
    <div className={`flex flex-col ${heightClass} ${className}`}>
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
          <span className="text-xs text-muted-foreground">
            {streamState === 'open'
              ? 'متصل'
              : streamState === 'connecting'
                ? 'در حال اتصال…'
                : 'قطع'}
          </span>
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
        <p className="px-3 pb-1 text-xs text-warning">
          این گفتگو توسط پشتیبانی بسته شده است؛ ارسال پیام جدید آن را دوباره باز می‌کند.
        </p>
      ) : null}
      {error ? <p className="px-3 pb-1 text-xs text-destructive">{error}</p> : null}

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
    </div>
  );
}
