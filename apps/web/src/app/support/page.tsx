'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import {
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_PRIORITY_STYLES,
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  TICKET_STATUS_STYLES,
  formatTicketDate,
} from '@/lib/tickets';
import type {
  TicketCategory,
  TicketDetail,
  TicketList,
  TicketPriority,
  TicketStatus,
} from '@/lib/types';
import { useSession } from '@/lib/use-session';
import { ArrowRight } from 'lucide-react';
import { ChatMessage as ChatBubble } from '@/components/ui/chat-message';

const CATEGORIES = Object.keys(TICKET_CATEGORY_LABELS) as TicketCategory[];
const PRIORITIES = Object.keys(TICKET_PRIORITY_LABELS) as TicketPriority[];
type Filter = 'ALL' | TicketStatus;

export default function SupportPage() {
  const session = useSession();
  const [list, setList] = useState<TicketList | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('GENERAL');
  const [priority, setPriority] = useState<TicketPriority>('NORMAL');
  const [message, setMessage] = useState('');

  const loadList = useCallback(async () => {
    const result = await api.listMyTickets();
    setList(result);
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setLoadingDetail(true);
    try {
      setDetail(await api.getMyTicket(id));
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'دریافت تیکت ناموفق بود.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (session.status !== 'ready') return;
    void loadList().catch(() => setError('دریافت تیکت‌ها ناموفق بود.'));
    const params = new URLSearchParams(window.location.search);
    const queryId = params.get('ticket');
    if (queryId) setSelectedId(queryId);
    const querySubject = params.get('subject');
    const queryMessage = params.get('message');
    const queryCategory = params.get('category');
    if (querySubject || queryMessage) {
      setSubject(querySubject ?? '');
      setMessage(queryMessage ?? '');
      if (queryCategory && queryCategory in TICKET_CATEGORY_LABELS) {
        setCategory(queryCategory as TicketCategory);
      }
      setShowNew(true);
      setSelectedId(null);
      setDetail(null);
    }
  }, [session.status, loadList]);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  async function createTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await api.createTicket({ subject, message, category, priority });
      setSubject('');
      setMessage('');
      setCategory('GENERAL');
      setPriority('NORMAL');
      setShowNew(false);
      await loadList();
      setSelectedId(created.id);
    } catch (createError) {
      setError(createError instanceof ApiError ? createError.message : 'ثبت تیکت ناموفق بود.');
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || !reply.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.replyToTicket(selectedId, reply.trim());
      setReply('');
      await Promise.all([loadDetail(selectedId), loadList()]);
    } catch (replyError) {
      setError(replyError instanceof ApiError ? replyError.message : 'ارسال پاسخ ناموفق بود.');
    } finally {
      setBusy(false);
    }
  }

  async function closeTicket() {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await api.closeTicket(selectedId);
      await Promise.all([loadDetail(selectedId), loadList()]);
    } catch (closeError) {
      setError(closeError instanceof ApiError ? closeError.message : 'بستن تیکت ناموفق بود.');
    } finally {
      setBusy(false);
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
        <h1 className="text-xl font-bold">برای استفاده از پشتیبانی وارد شوید</h1>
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

  const items = (list?.items ?? []).filter((ticket) =>
    filter === 'ALL' ? true : ticket.status === filter,
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
            <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
          </Link>
          <h1 className="text-2xl font-extrabold">مرکز پشتیبانی</h1>
          <p className="text-sm text-muted-foreground">
            تیکت جدید ثبت کنید یا گفتگوهای قبلی خود را پیگیری کنید.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/chat"
            className="focus-ring rounded-full border border-border px-5 py-2 text-sm text-muted-foreground transition hover:border-brand/40 hover:text-foreground"
          >
            گفتگوی زنده
          </Link>
          <button
            type="button"
            onClick={() => {
              setShowNew(true);
              setSelectedId(null);
              setDetail(null);
            }}
            className="focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90"
          >
            + تیکت جدید
          </button>
        </div>
      </header>

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              active={filter === 'ALL'}
              onClick={() => setFilter('ALL')}
              label={`همه (${list?.items.length ?? 0})`}
            />
            {TICKET_STATUSES.map((status) => (
              <FilterChip
                key={status}
                active={filter === status}
                onClick={() => setFilter(status)}
                label={`${TICKET_STATUS_LABELS[status]} (${list?.counts[status] ?? 0})`}
              />
            ))}
          </div>

          {list === null ? (
            <div className="card-surface grid min-h-32 place-items-center p-6 text-sm text-muted-foreground">
              در حال دریافت تیکت‌ها…
            </div>
          ) : items.length === 0 ? (
            <div className="card-surface px-5 py-10 text-center text-sm text-muted-foreground">
              تیکتی در این وضعیت وجود ندارد.
            </div>
          ) : (
            <ul className="space-y-2">
              {items.map((ticket) => (
                <li key={ticket.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNew(false);
                      setSelectedId(ticket.id);
                    }}
                    className={`w-full space-y-2 rounded-2xl border p-4 text-end transition ${
                      selectedId === ticket.id
                        ? 'border-brand/40 bg-brand/10 '
                        : 'border-border bg-card hover:border-brand/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-1 text-sm font-bold">{ticket.subject}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${TICKET_STATUS_STYLES[ticket.status]}`}
                      >
                        {TICKET_STATUS_LABELS[ticket.status]}
                      </span>
                    </div>
                    {ticket.lastMessage ? (
                      <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                        {ticket.lastMessage.body}
                      </p>
                    ) : null}
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{TICKET_CATEGORY_LABELS[ticket.category]}</span>
                      <span>{formatTicketDate(ticket.lastMessageAt)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="min-w-0">
          {showNew ? (
            <form onSubmit={createTicket} className="card-surface space-y-3 p-5">
              <h2 className="font-bold">ثبت تیکت جدید</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span className="text-muted-foreground">موضوع</span>
                  <input
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    required
                    minLength={3}
                    maxLength={160}
                    className="focus-ring w-full rounded-control border-line border-border bg-card px-3 py-2"
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="text-muted-foreground">دسته‌بندی</span>
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value as TicketCategory)}
                    className="focus-ring w-full rounded-control border-line border-border bg-card px-3 py-2"
                  >
                    {CATEGORIES.map((value) => (
                      <option key={value} value={value}>
                        {TICKET_CATEGORY_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-sm">
                  <span className="text-muted-foreground">اولویت</span>
                  <select
                    value={priority}
                    onChange={(event) => setPriority(event.target.value as TicketPriority)}
                    className="focus-ring w-full rounded-control border-line border-border bg-card px-3 py-2"
                  >
                    {PRIORITIES.map((value) => (
                      <option key={value} value={value}>
                        {TICKET_PRIORITY_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">پیام</span>
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  required
                  rows={6}
                  maxLength={5000}
                  className="focus-ring w-full resize-y rounded-control border-line border-border bg-card px-3 py-2"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {busy ? 'در حال ارسال…' : 'ارسال تیکت'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="focus-ring rounded-full border border-border px-5 py-2 text-sm text-muted-foreground"
                >
                  انصراف
                </button>
              </div>
            </form>
          ) : !selectedId ? (
            <div className="card-surface grid min-h-64 place-items-center p-8 text-center text-sm text-muted-foreground">
              یک تیکت را از فهرست انتخاب کنید یا تیکت جدید بسازید.
            </div>
          ) : loadingDetail && !detail ? (
            <div className="card-surface grid min-h-64 place-items-center p-8 text-sm text-muted-foreground">
              در حال دریافت گفتگو…
            </div>
          ) : detail ? (
            <div className="card-surface flex min-h-64 flex-col">
              <header className="space-y-2 border-b border-border p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-lg font-bold">{detail.subject}</h2>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${TICKET_STATUS_STYLES[detail.status]}`}
                  >
                    {TICKET_STATUS_LABELS[detail.status]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>{TICKET_CATEGORY_LABELS[detail.category]}</span>
                  <span className={TICKET_PRIORITY_STYLES[detail.priority]}>
                    اولویت: {TICKET_PRIORITY_LABELS[detail.priority]}
                  </span>
                  <span>ایجاد: {formatTicketDate(detail.createdAt)}</span>
                  {detail.status !== 'CLOSED' ? (
                    <button
                      type="button"
                      onClick={closeTicket}
                      disabled={busy}
                      className="focus-ring ms-auto rounded-full border border-border px-3 py-1 text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
                    >
                      بستن تیکت
                    </button>
                  ) : null}
                </div>
              </header>

              <div className="flex-1 space-y-3 p-5">
                {detail.messages.map((item) => (
                  <ChatBubble
                    key={item.id}
                    role={item.authorRole === 'ADMIN' ? 'assistant' : 'user'}
                    name={item.authorRole === 'ADMIN' ? 'پشتیبانی' : 'شما'}
                    time={new Date(item.createdAt)}
                  >
                    {item.body}
                  </ChatBubble>
                ))}
              </div>

              <form onSubmit={sendReply} className="space-y-2 border-t border-border p-5">
                {detail.status === 'CLOSED' ? (
                  <p className="text-xs text-muted-foreground">
                    این تیکت بسته شده است؛ ارسال پیام جدید آن را دوباره باز می‌کند.
                  </p>
                ) : null}
                <textarea
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  rows={3}
                  maxLength={5000}
                  placeholder="پاسخ خود را بنویسید…"
                  className="focus-ring w-full resize-y rounded-control border-line border-border bg-card px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy || !reply.trim()}
                  className="focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {busy ? 'در حال ارسال…' : 'ارسال پاسخ'}
                </button>
              </form>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`focus-ring rounded-full px-3 py-1.5 text-xs font-bold transition ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'border border-border bg-card text-muted-foreground hover:text-foreground'
      }`}
    >
      {label}
    </button>
  );
}
