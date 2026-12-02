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
  AdminAssignee,
  TicketDetail,
  TicketList,
  TicketPriority,
  TicketStatus,
} from '@/lib/types';
import { useSession } from '@/lib/use-session';
import { ArrowRight } from 'lucide-react';

const PRIORITIES = Object.keys(TICKET_PRIORITY_LABELS) as TicketPriority[];
type Filter = 'ALL' | TicketStatus;

export default function AdminTicketsPage() {
  const session = useSession();
  const [list, setList] = useState<TicketList | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [priority, setPriority] = useState<'' | TicketPriority>('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [assignees, setAssignees] = useState<AdminAssignee[]>([]);
  const [reply, setReply] = useState('');
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    const result = await api.adminTickets({
      status: filter === 'ALL' ? undefined : filter,
      priority: priority || undefined,
      q: query || undefined,
    });
    setList(result);
  }, [filter, priority, query]);

  const loadDetail = useCallback(async (id: string) => {
    setDetail(await api.adminTicket(id));
  }, []);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void loadList().catch(() => setError('دریافت تیکت‌ها ناموفق بود.'));
  }, [session, loadList]);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void api
      .adminTicketAssignees()
      .then(setAssignees)
      .catch(() => setAssignees([]));
    const queryId = new URLSearchParams(window.location.search).get('ticket');
    if (queryId) setSelectedId(queryId);
  }, [session]);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId).catch(() => setError('دریافت تیکت ناموفق بود.'));
  }, [selectedId, loadDetail]);

  async function updateTicket(patch: {
    status?: TicketStatus;
    priority?: TicketPriority;
    assignedToId?: string | null;
  }) {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateAdminTicket(selectedId, patch);
      await Promise.all([loadDetail(selectedId), loadList()]);
    } catch (updateError) {
      setError(
        updateError instanceof ApiError ? updateError.message : 'به‌روزرسانی تیکت ناموفق بود.',
      );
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
      await api.adminReplyToTicket(selectedId, reply.trim(), internal);
      setReply('');
      setInternal(false);
      await Promise.all([loadDetail(selectedId), loadList()]);
    } catch (replyError) {
      setError(replyError instanceof ApiError ? replyError.message : 'ارسال پاسخ ناموفق بود.');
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
        <h1 className="text-xl font-bold">برای مدیریت تیکت‌ها وارد شوید</h1>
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
        <h1 className="text-2xl font-extrabold">تیکت‌های پشتیبانی</h1>
        <p className="text-sm text-muted-foreground">
          به تیکت‌های کاربران پاسخ دهید و وضعیت آن‌ها را مدیریت کنید.
        </p>
      </header>

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <FilterChip
          active={filter === 'ALL'}
          onClick={() => setFilter('ALL')}
          label={`همه (${list?.total ?? 0})`}
        />
        {TICKET_STATUSES.map((status) => (
          <FilterChip
            key={status}
            active={filter === status}
            onClick={() => setFilter(status)}
            label={`${TICKET_STATUS_LABELS[status]} (${list?.counts[status] ?? 0})`}
          />
        ))}
        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value as '' | TicketPriority)}
          className="focus-ring rounded-full border border-border bg-card px-3 py-1.5 text-xs"
        >
          <option value="">همه اولویت‌ها</option>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {TICKET_PRIORITY_LABELS[value]}
            </option>
          ))}
        </select>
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
            placeholder="جستجو در موضوع یا کاربر"
            className="focus-ring w-48 rounded-full border border-border bg-card px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="focus-ring rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            جستجو
          </button>
        </form>
      </div>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-2">
          {list === null ? (
            <div className="card-surface grid min-h-32 place-items-center p-6 text-sm text-muted-foreground">
              در حال دریافت تیکت‌ها…
            </div>
          ) : list.items.length === 0 ? (
            <div className="card-surface px-5 py-10 text-center text-sm text-muted-foreground">
              تیکتی با این فیلتر وجود ندارد.
            </div>
          ) : (
            <ul className="space-y-2">
              {list.items.map((ticket) => (
                <li key={ticket.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(ticket.id)}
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
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {ticket.lastMessage?.body ?? 'بدون پیام'}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {ticket.user?.displayName ??
                          ticket.user?.phone ??
                          ticket.user?.email ??
                          'کاربر'}
                      </span>
                      <span className={TICKET_PRIORITY_STYLES[ticket.priority]}>
                        {TICKET_PRIORITY_LABELS[ticket.priority]}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatTicketDate(ticket.lastMessageAt)}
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
              یک تیکت را از فهرست انتخاب کنید.
            </div>
          ) : !detail ? (
            <div className="card-surface grid min-h-64 place-items-center p-8 text-sm text-muted-foreground">
              در حال دریافت گفتگو…
            </div>
          ) : (
            <div className="card-surface flex min-h-64 flex-col">
              <header className="space-y-3 border-b border-border p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">{detail.subject}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {detail.user?.displayName ?? 'کاربر'} ·{' '}
                      <span dir="ltr">{detail.user?.phone ?? detail.user?.email ?? '—'}</span>
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${TICKET_STATUS_STYLES[detail.status]}`}
                  >
                    {TICKET_STATUS_LABELS[detail.status]}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="flex items-center gap-1 text-muted-foreground">
                    وضعیت
                    <select
                      value={detail.status}
                      onChange={(event) =>
                        updateTicket({ status: event.target.value as TicketStatus })
                      }
                      disabled={busy}
                      className="focus-ring rounded-lg border border-border bg-card px-2 py-1"
                    >
                      {TICKET_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {TICKET_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1 text-muted-foreground">
                    اولویت
                    <select
                      value={detail.priority}
                      onChange={(event) =>
                        updateTicket({ priority: event.target.value as TicketPriority })
                      }
                      disabled={busy}
                      className="focus-ring rounded-lg border border-border bg-card px-2 py-1"
                    >
                      {PRIORITIES.map((value) => (
                        <option key={value} value={value}>
                          {TICKET_PRIORITY_LABELS[value]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1 text-muted-foreground">
                    مسئول
                    <select
                      value={detail.assignedTo?.id ?? ''}
                      onChange={(event) =>
                        updateTicket({ assignedToId: event.target.value || null })
                      }
                      disabled={busy}
                      className="focus-ring rounded-lg border border-border bg-card px-2 py-1"
                    >
                      <option value="">بدون مسئول</option>
                      {assignees.map((admin) => (
                        <option key={admin.id} value={admin.id}>
                          {admin.displayName ?? admin.email ?? admin.id}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="text-muted-foreground">
                    {TICKET_CATEGORY_LABELS[detail.category]}
                  </span>
                  <span className="text-muted-foreground">
                    ایجاد: {formatTicketDate(detail.createdAt)}
                  </span>
                </div>
              </header>

              <div className="flex-1 space-y-3 p-5">
                {detail.messages.map((item) => (
                  <article
                    key={item.id}
                    className={`max-w-[85%] space-y-1 rounded-2xl border px-4 py-3 ${
                      item.isInternal
                        ? 'border-warning/40 bg-warning/10'
                        : item.authorRole === 'ADMIN'
                          ? 'border-brand/40 bg-brand/10'
                          : 'border-border bg-secondary'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span className="font-bold">
                        {item.isInternal
                          ? 'یادداشت داخلی'
                          : item.authorRole === 'ADMIN'
                            ? 'پشتیبانی'
                            : 'کاربر'}
                      </span>
                      <span>{formatTicketDate(item.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-7">{item.body}</p>
                  </article>
                ))}
              </div>

              <form onSubmit={sendReply} className="space-y-2 border-t border-border p-5">
                <textarea
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  rows={3}
                  maxLength={5000}
                  placeholder="پاسخ به کاربر یا یادداشت داخلی…"
                  className="focus-ring w-full resize-y rounded-control border-line border-border bg-card px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={busy || !reply.trim()}
                    className="focus-ring rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                  >
                    {busy ? 'در حال ارسال…' : internal ? 'ثبت یادداشت' : 'ارسال پاسخ'}
                  </button>
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={internal}
                      onChange={(event) => setInternal(event.target.checked)}
                      className="accent-brand"
                    />
                    یادداشت داخلی (برای کاربر ارسال نشود)
                  </label>
                </div>
              </form>
            </div>
          )}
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
