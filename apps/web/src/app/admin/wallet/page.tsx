'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowRight, Save, Search, Wallet as WalletIcon } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { faNumber, formatToman } from '@/lib/utils';
import type {
  AdminWalletAccountList,
  AdminWalletTransactionList,
  WalletSettings,
  WalletTransactionType,
} from '@/lib/types';
import { AdminLoading } from '@/components/admin-loading';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field, Input, Select } from '@/components/ui/input';

const TX_TYPE_LABELS: Record<WalletTransactionType, string> = {
  TOPUP: 'شارژ',
  PAYMENT: 'پرداخت',
  REFUND: 'بازگشت وجه',
  ADJUSTMENT: 'اصلاح',
};

type Tab = 'accounts' | 'transactions';

export default function AdminWalletPage() {
  const session = useSession();
  const [tab, setTab] = useState<Tab>('accounts');
  const [settings, setSettings] = useState<WalletSettings | null>(null);
  const [form, setForm] = useState<WalletSettings | null>(null);
  const [accounts, setAccounts] = useState<AdminWalletAccountList | null>(null);
  const [transactions, setTransactions] = useState<AdminWalletTransactionList | null>(null);
  const [accountPage, setAccountPage] = useState(1);
  const [txPage, setTxPage] = useState(1);
  const [accountSearch, setAccountSearch] = useState('');
  const [txSearch, setTxSearch] = useState('');
  const [txType, setTxType] = useState<WalletTransactionType | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const data = await api.adminWalletSettings();
      setSettings(data);
      setForm(data);
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }, []);

  const loadAccounts = useCallback(
    async (targetPage: number) => {
      try {
        setAccounts(
          await api.adminWalletAccounts({
            page: targetPage,
            pageSize: 15,
            ...(accountSearch.trim() ? { search: accountSearch.trim() } : {}),
          }),
        );
        setError(null);
      } catch (loadError) {
        setError(messageOf(loadError));
      }
    },
    [accountSearch],
  );

  const loadTransactions = useCallback(
    async (targetPage: number) => {
      try {
        setTransactions(
          await api.adminWalletTransactions({
            page: targetPage,
            pageSize: 15,
            ...(txType ? { type: txType } : {}),
            ...(txSearch.trim() ? { search: txSearch.trim() } : {}),
          }),
        );
        setError(null);
      } catch (loadError) {
        setError(messageOf(loadError));
      }
    },
    [txType, txSearch],
  );

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void loadSettings();
    void loadAccounts(1);
    void loadTransactions(1);
  }, [session, loadSettings, loadAccounts, loadTransactions]);

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await api.adminUpdateWalletSettings(form);
      setSettings(saved);
      setForm(saved);
      setNotice('تنظیمات کیف پول ذخیره شد.');
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSavingSettings(false);
    }
  }

  function applyAccountSearch(event: FormEvent) {
    event.preventDefault();
    setAccountPage(1);
    void loadAccounts(1);
  }

  function applyTxSearch(event: FormEvent) {
    event.preventDefault();
    setTxPage(1);
    void loadTransactions(1);
  }

  if (session.status === 'loading') return <AdminLoading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  const accountPages = accounts ? Math.max(1, Math.ceil(accounts.total / accounts.pageSize)) : 1;
  const txPages = transactions
    ? Math.max(1, Math.ceil(transactions.total / transactions.pageSize))
    : 1;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <WalletIcon className="size-6 text-brand" aria-hidden />
          کیف پول کاربران
        </h1>
        <p className="text-sm text-muted-foreground">
          تعیین حداقل واریز و حداکثر موجودی، مشاهده موجودی کاربران و لاگ تراکنش‌ها.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive" title="عملیات ناموفق بود">
          {error}
        </Alert>
      ) : null}
      {notice ? <Alert variant="success" title={notice} /> : null}

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="text-lg font-bold">تنظیمات کیف پول</h2>
          <p className="text-xs text-muted-foreground">
            این مقادیر بر شارژ کیف پول همه کاربران اعمال می‌شود.
          </p>
        </div>
        {form ? (
          <form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-3">
            <Field label="حداقل مبلغ واریز (تومان)">
              <Input
                type="number"
                min={0}
                value={form.minTopupToman}
                onChange={(event) =>
                  setForm({ ...form, minTopupToman: Number(event.target.value) || 0 })
                }
              />
            </Field>
            <Field label="حداکثر موجودی کیف پول (تومان)">
              <Input
                type="number"
                min={0}
                value={form.maxBalanceToman}
                onChange={(event) =>
                  setForm({ ...form, maxBalanceToman: Number(event.target.value) || 0 })
                }
              />
            </Field>
            <Field label="وضعیت">
              <Select
                value={form.enabled ? 'enabled' : 'disabled'}
                onChange={(event) =>
                  setForm({ ...form, enabled: event.target.value === 'enabled' })
                }
              >
                <option value="enabled">فعال</option>
                <option value="disabled">غیرفعال</option>
              </Select>
            </Field>
            <div className="sm:col-span-3">
              <Button type="submit" disabled={savingSettings}>
                <Save className="size-4" aria-hidden />
                {savingSettings ? 'در حال ذخیره…' : 'ذخیره تنظیمات'}
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">در حال بارگذاری تنظیمات…</p>
        )}
        {settings ? (
          <p className="text-xs text-muted-foreground">
            حداقل واریز فعلی: {formatToman(settings.minTopupToman)} تومان · حداکثر موجودی:{' '}
            {formatToman(settings.maxBalanceToman)} تومان
          </p>
        ) : null}
      </Card>

      <div className="flex gap-2">
        <Button
          variant={tab === 'accounts' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTab('accounts')}
        >
          موجودی کاربران
        </Button>
        <Button
          variant={tab === 'transactions' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTab('transactions')}
        >
          لاگ تراکنش‌ها
        </Button>
      </div>

      {tab === 'accounts' ? (
        <Card className="space-y-4 p-5">
          <form onSubmit={applyAccountSearch} className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Input
              value={accountSearch}
              onChange={(event) => setAccountSearch(event.target.value)}
              placeholder="نام، ایمیل یا شماره موبایل"
              aria-label="جست‌وجوی کاربر"
            />
            <Button type="submit" variant="outline">
              <Search className="size-4" aria-hidden />
              جست‌وجو
            </Button>
          </form>
          {!accounts ? (
            <p className="text-sm text-muted-foreground">در حال بارگذاری…</p>
          ) : accounts.items.length === 0 ? (
            <EmptyState title="کاربری پیدا نشد" description="عبارت جست‌وجو را تغییر دهید." />
          ) : (
            <ul className="divide-y divide-border">
              {accounts.items.map((account) => (
                <li
                  key={account.userId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-bold">
                      {account.displayName ?? account.phone ?? account.email ?? 'کاربر'}
                    </p>
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {account.phone ?? account.email ?? account.userId}
                    </p>
                  </div>
                  <div className="text-end">
                    <p className="text-sm font-bold">{formatToman(account.balanceToman)} تومان</p>
                    <p className="text-xs text-muted-foreground">
                      {account.updatedAt
                        ? `آخرین به‌روزرسانی: ${new Date(account.updatedAt).toLocaleDateString('fa-IR')}`
                        : 'بدون تراکنش'}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pagination
            page={accountPage}
            totalPages={accountPages}
            total={accounts?.total ?? 0}
            onChange={(next) => {
              setAccountPage(next);
              void loadAccounts(next);
            }}
          />
        </Card>
      ) : (
        <Card className="space-y-4 p-5">
          <form onSubmit={applyTxSearch} className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <Input
              value={txSearch}
              onChange={(event) => setTxSearch(event.target.value)}
              placeholder="نام، موبایل یا توضیح تراکنش"
              aria-label="جست‌وجوی تراکنش"
            />
            <Select
              value={txType}
              onChange={(event) => setTxType(event.target.value as WalletTransactionType | '')}
              aria-label="نوع تراکنش"
            >
              <option value="">همه انواع</option>
              <option value="TOPUP">شارژ</option>
              <option value="PAYMENT">پرداخت</option>
              <option value="REFUND">بازگشت وجه</option>
              <option value="ADJUSTMENT">اصلاح</option>
            </Select>
            <Button type="submit" variant="outline">
              <Search className="size-4" aria-hidden />
              جست‌وجو
            </Button>
          </form>
          {!transactions ? (
            <p className="text-sm text-muted-foreground">در حال بارگذاری…</p>
          ) : transactions.items.length === 0 ? (
            <EmptyState title="تراکنشی پیدا نشد" description="با تغییر فیلترها دوباره تلاش کنید." />
          ) : (
            <ul className="divide-y divide-border">
              {transactions.items.map((tx) => {
                const credit = tx.amountToman >= 0;
                return (
                  <li
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold">
                        {tx.user.displayName ?? tx.user.phone ?? tx.user.email ?? 'کاربر'}
                        <Badge className="ms-2 rounded-full bg-secondary px-2 py-0.5 text-[10px]">
                          {TX_TYPE_LABELS[tx.type]}
                        </Badge>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tx.description ? `${tx.description} · ` : ''}
                        {new Date(tx.createdAt).toLocaleString('fa-IR')}
                      </p>
                    </div>
                    <div className="text-end">
                      <p
                        className={
                          credit
                            ? 'text-sm font-bold text-success'
                            : 'text-sm font-bold text-destructive'
                        }
                      >
                        {credit ? '+' : '−'}
                        {formatToman(Math.abs(tx.amountToman))}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        مانده: {formatToman(tx.balanceAfterToman)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination
            page={txPage}
            totalPages={txPages}
            total={transactions?.total ?? 0}
            onChange={(next) => {
              setTxPage(next);
              void loadTransactions(next);
            }}
          />
        </Card>
      )}
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
      <p className="text-xs text-muted-foreground">{faNumber(total)} مورد</p>
      {totalPages > 1 ? (
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange(Math.max(1, page - 1))}
            disabled={page <= 1}
          >
            صفحه قبل
          </Button>
          <span className="text-xs text-muted-foreground">
            صفحه {faNumber(page)} از {faNumber(totalPages)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
          >
            صفحه بعد
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function LoginRequired({ message }: { message: string }) {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">برای مدیریت وارد شوید</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link href="/auth" className={buttonClasses('default', 'md')}>
        ورود به حساب
      </Link>
    </div>
  );
}

function Forbidden() {
  return (
    <div className="card-surface mx-auto max-w-md space-y-4 p-8 text-center">
      <h1 className="text-xl font-bold">دسترسی مدیر لازم است</h1>
      <p className="text-sm text-muted-foreground">این بخش فقط برای مدیران پلتفرم در دسترس است.</p>
      <Link href="/dashboard" className={buttonClasses('default', 'md')}>
        بازگشت به داشبورد
      </Link>
    </div>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'عملیات ناموفق بود.';
}
