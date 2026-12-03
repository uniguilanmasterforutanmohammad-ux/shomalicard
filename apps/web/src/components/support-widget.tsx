'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import {
  TICKET_CATEGORY_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_STATUS_STYLES,
  formatTicketDate,
} from '@/lib/tickets';
import type { TicketCategory, TicketSummary } from '@/lib/types';
import { useSession } from '@/lib/use-session';
import { LiveChatPanel } from './live-chat-panel';

const CATEGORIES = Object.keys(TICKET_CATEGORY_LABELS) as TicketCategory[];
type Tab = 'chat' | 'ticket';

export function SupportWidget() {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('chat');
  const [tickets, setTickets] = useState<TicketSummary[] | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<TicketCategory>('GENERAL');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || tab !== 'ticket' || session.status !== 'ready') return;
    let cancelled = false;
    api
      .listMyTickets()
      .then((result) => {
        if (!cancelled) setTickets(result.items);
      })
      .catch(() => {
        if (!cancelled) setTickets([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, session.status, createdId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api.createTicket({ subject, message, category });
      setCreatedId(result.id);
      setSubject('');
      setMessage('');
      setCategory('GENERAL');
    } catch (submitError) {
      setError(submitError instanceof ApiError ? submitError.message : 'ثبت تیکت ناموفق بود.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-24 start-5 z-50 flex flex-col items-start gap-3 xl:bottom-5">
      {open ? (
        <section className="card-surface flex max-h-[80vh] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden shadow-overlay">
          <header className="flex items-start justify-between gap-2 border-b border-border bg-secondary/60 px-4 py-3">
            <div>
              <h2 className="text-sm font-bold">پشتیبانی شمالی‌کارد</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                گفتگوی زنده برای پاسخ سریع، یا ثبت تیکت برای پیگیری.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="بستن پشتیبانی"
              className="focus-ring grid size-11 place-items-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </header>

          <div className="grid grid-cols-2 gap-1 border-b border-border p-2">
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={`focus-ring rounded-xl px-3 py-2 text-xs font-bold transition ${
                tab === 'chat'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              گفتگوی زنده
            </button>
            <button
              type="button"
              onClick={() => setTab('ticket')}
              className={`focus-ring rounded-xl px-3 py-2 text-xs font-bold transition ${
                tab === 'ticket'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              تیکت
            </button>
          </div>

          {tab === 'chat' ? (
            <LiveChatPanel heightClass="h-[420px]" />
          ) : (
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {session.status === 'loading' ? (
                <p className="py-6 text-center text-sm text-muted-foreground">در حال بررسی حساب…</p>
              ) : session.status === 'error' ? (
                <div className="space-y-3 py-4 text-center">
                  <p className="text-sm text-muted-foreground">برای ثبت تیکت وارد شوید.</p>
                  <Link
                    href="/auth"
                    className="focus-ring inline-flex rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
                  >
                    ورود / ثبت‌نام
                  </Link>
                </div>
              ) : createdId ? (
                <div className="space-y-3 py-4 text-center">
                  <p className="text-sm font-bold text-success">تیکت شما ثبت شد ✓</p>
                  <p className="text-xs text-muted-foreground">
                    پاسخ پشتیبانی برای شما اعلان و ایمیل می‌شود.
                  </p>
                  <Link
                    href={`/support?ticket=${createdId}`}
                    onClick={() => setOpen(false)}
                    className="focus-ring inline-flex rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
                  >
                    مشاهده تیکت
                  </Link>
                </div>
              ) : (
                <>
                  <form onSubmit={submit} className="space-y-2">
                    <input
                      value={subject}
                      onChange={(event) => setSubject(event.target.value)}
                      placeholder="موضوع"
                      required
                      minLength={3}
                      maxLength={160}
                      className="focus-ring w-full rounded-control border-line border-border bg-card px-3 py-2 text-sm"
                    />
                    <select
                      value={category}
                      onChange={(event) => setCategory(event.target.value as TicketCategory)}
                      className="focus-ring w-full rounded-control border-line border-border bg-card px-3 py-2 text-sm"
                    >
                      {CATEGORIES.map((value) => (
                        <option key={value} value={value}>
                          {TICKET_CATEGORY_LABELS[value]}
                        </option>
                      ))}
                    </select>
                    <textarea
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      placeholder="پیام شما…"
                      required
                      rows={3}
                      maxLength={5000}
                      className="focus-ring w-full resize-none rounded-control border-line border-border bg-card px-3 py-2 text-sm"
                    />
                    {error ? <p className="text-xs text-destructive">{error}</p> : null}
                    <button
                      type="submit"
                      disabled={busy}
                      className="focus-ring w-full rounded-xl bg-primary py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                    >
                      {busy ? 'در حال ارسال…' : 'ارسال تیکت'}
                    </button>
                  </form>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-muted-foreground">تیکت‌های اخیر</p>
                    {tickets === null ? (
                      <p className="text-xs text-muted-foreground">در حال بارگذاری…</p>
                    ) : tickets.length === 0 ? (
                      <p className="text-xs text-muted-foreground">هنوز تیکتی ثبت نکرده‌اید.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {tickets.slice(0, 3).map((ticket) => (
                          <li key={ticket.id}>
                            <Link
                              href={`/support?ticket=${ticket.id}`}
                              onClick={() => setOpen(false)}
                              className="focus-ring flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs transition hover:border-brand/40"
                            >
                              <span className="min-w-0 flex-1 truncate">{ticket.subject}</span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${TICKET_STATUS_STYLES[ticket.status]}`}
                              >
                                {TICKET_STATUS_LABELS[ticket.status]}
                              </span>
                            </Link>
                            <p className="mt-1 px-1 text-xs text-muted-foreground">
                              {formatTicketDate(ticket.lastMessageAt)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Link
                      href="/support"
                      onClick={() => setOpen(false)}
                      className="block text-center text-xs text-brand hover:text-brand"
                    >
                      مشاهده مرکز تیکت‌ها
                    </Link>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="پشتیبانی"
        className="focus-ring flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 py-3 text-sm font-bold text-brand-foreground transition-colors hover:bg-brand/90"
      >
        <MessageCircle className="size-4" aria-hidden />
        پشتیبانی
      </button>
    </div>
  );
}
