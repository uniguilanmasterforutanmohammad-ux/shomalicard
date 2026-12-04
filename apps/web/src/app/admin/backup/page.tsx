'use client';

import Link from 'next/link';
import { type ComponentType, useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Database,
  Download,
  HardDrive,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { BackupItem, BackupSource, BackupStatus } from '@/lib/types';
import { faNumber } from '@/lib/utils';
import { AdminLoading } from '@/components/admin-loading';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const SOURCE_LABELS: Record<BackupSource, string> = {
  local: 'لوکال',
  drive: 'هارد',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${faNumber(bytes)} بایت`;
  if (bytes < 1024 ** 2) return `${faNumber(Math.round(bytes / 1024))} کیلوبایت`;
  if (bytes < 1024 ** 3) return `${faNumber(Math.round(bytes / 1024 ** 2))} مگابایت`;
  return `${faNumber(Math.round(bytes / 1024 ** 3))} گیگابایت`;
}

function primarySource(item: BackupItem): BackupSource {
  return item.sources.includes('local') ? 'local' : 'drive';
}

export default function AdminBackupPage() {
  const session = useSession();
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [items, setItems] = useState<BackupItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [autoHour, setAutoHour] = useState(3);
  const [restoreTarget, setRestoreTarget] = useState<BackupItem | null>(null);
  const [restoreText, setRestoreText] = useState('');

  const load = useCallback(async () => {
    try {
      const [nextStatus, nextItems] = await Promise.all([
        api.adminBackupStatus(),
        api.adminBackups(),
      ]);
      setStatus(nextStatus);
      setItems(nextItems);
      setAutoEnabled(nextStatus.auto.enabled);
      setAutoHour(nextStatus.auto.hour);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'دریافت وضعیت بکاپ ناموفق بود.');
    }
  }, []);

  useEffect(() => {
    if (session.status !== 'ready' || session.user.role !== 'ADMIN') return;
    void load();
  }, [session, load]);

  async function createBackup() {
    setBusy('create');
    setNotice(null);
    try {
      const result = await api.adminCreateBackup({ copyToDrive: true });
      setNotice(`بکاپ ${result.id} ساخته شد (${formatBytes(result.size)}).`);
      await load();
    } catch (createError) {
      setError(createError instanceof ApiError ? createError.message : 'ساخت بکاپ ناموفق بود.');
    } finally {
      setBusy(null);
    }
  }

  async function saveSettings() {
    setBusy('settings');
    setNotice(null);
    try {
      await api.adminUpdateBackupSettings({ enabled: autoEnabled, hour: autoHour });
      setNotice('تنظیمات بکاپ خودکار ذخیره شد.');
      await load();
    } catch (saveError) {
      setError(saveError instanceof ApiError ? saveError.message : 'ذخیره تنظیمات ناموفق بود.');
    } finally {
      setBusy(null);
    }
  }

  async function download(item: BackupItem) {
    setBusy(`download:${item.id}`);
    try {
      const blob = await api.adminDownloadBackup(item.id, primarySource(item));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = item.id;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError instanceof ApiError ? downloadError.message : 'دانلود ناموفق بود.');
    } finally {
      setBusy(null);
    }
  }

  async function remove(item: BackupItem) {
    if (!window.confirm(`بکاپ ${item.id} از همه‌ی منابع حذف شود؟`)) return;
    setBusy(`delete:${item.id}`);
    try {
      await Promise.all(item.sources.map((source) => api.adminDeleteBackup(item.id, source)));
      setNotice(`بکاپ ${item.id} حذف شد.`);
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof ApiError ? deleteError.message : 'حذف بکاپ ناموفق بود.');
    } finally {
      setBusy(null);
    }
  }

  async function restore() {
    if (!restoreTarget || restoreText !== 'RESTORE') return;
    setBusy(`restore:${restoreTarget.id}`);
    setNotice(null);
    try {
      const result = await api.adminRestoreBackup(
        restoreTarget.id,
        primarySource(restoreTarget),
        restoreText,
      );
      setNotice(`ریستور انجام شد. بکاپ ایمنی: ${result.safetyBackup}`);
      setRestoreTarget(null);
      setRestoreText('');
      await load();
    } catch (restoreError) {
      setError(restoreError instanceof ApiError ? restoreError.message : 'ریستور ناموفق بود.');
    } finally {
      setBusy(null);
    }
  }

  if (session.status === 'loading') return <AdminLoading />;
  if (session.status === 'error') return <LoginRequired message={session.message} />;
  if (session.user.role !== 'ADMIN') return <Forbidden />;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به پنل مدیریت
        </Link>
        <h1 className="text-2xl font-extrabold">بکاپ</h1>
        <p className="text-sm text-muted-foreground">
          بکاپ کامل دیتابیس، رسانه‌ها و کانفیگ؛ انتقال به هارد سرور، دانلود، حذف و ریستور.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive" title="خطا" role="alert">
          {error}
        </Alert>
      ) : null}
      {notice ? (
        <Alert variant="success" title="انجام شد" role="status">
          {notice}
        </Alert>
      ) : null}

      {status === null ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-surface" />
          <Skeleton className="h-28 rounded-surface" />
          <Skeleton className="h-28 rounded-surface" />
          <Skeleton className="h-28 rounded-surface" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={HardDrive}
            title="هارد بکاپ"
            value={status.driveEnabled ? (status.driveAvailable ? 'متصل' : 'غیرمتصل') : 'غیرفعال'}
            hint={status.driveDir}
          />
          <StatCard
            icon={Database}
            title="تعداد بکاپ"
            value={faNumber(status.count)}
            hint={`نگهداری: ${faNumber(status.keepLocal)} لوکال / ${faNumber(status.keepDrive)} هارد`}
          />
          <StatCard
            icon={Download}
            title="حجم کل"
            value={formatBytes(status.totalSize)}
            hint={status.backupDir}
          />
          <StatCard
            icon={Clock}
            title="آخرین بکاپ"
            value={
              status.lastRun ? new Date(status.lastRun.createdAt).toLocaleDateString('fa-IR') : '—'
            }
            hint={
              status.lastRun
                ? `${status.lastRun.id} · ${formatBytes(status.lastRun.size)}`
                : 'هنوز بکاپی ساخته نشده'
            }
          />
        </div>
      )}

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">بکاپ دستی</h2>
            <p className="text-xs text-muted-foreground">
              دیتابیس، همه‌ی فایل‌های MinIO و manifest با checksum در یک آرشیو.
            </p>
          </div>
          <Button onClick={createBackup} disabled={busy !== null}>
            <Plus className="size-4" aria-hidden />
            {busy === 'create' ? 'در حال ساخت…' : 'ساخت بکاپ'}
          </Button>
        </div>

        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground" htmlFor="auto-enabled">
              بکاپ خودکار روزانه
            </label>
            <Select
              id="auto-enabled"
              value={autoEnabled ? 'true' : 'false'}
              onChange={(event) => setAutoEnabled(event.target.value === 'true')}
            >
              <option value="true">فعال</option>
              <option value="false">غیرفعال</option>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground" htmlFor="auto-hour">
              ساعت اجرا ({status?.timeZone ?? 'Asia/Tehran'})
            </label>
            <Select
              id="auto-hour"
              value={String(autoHour)}
              onChange={(event) => setAutoHour(Number(event.target.value))}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {faNumber(hour)}:۰۰
                </option>
              ))}
            </Select>
          </div>
          <Button variant="outline" onClick={saveSettings} disabled={busy !== null}>
            <Save className="size-4" aria-hidden />
            ذخیره تنظیمات
          </Button>
        </div>
      </Card>

      {restoreTarget ? (
        <Card className="space-y-3 border-destructive/40 p-5">
          <div className="flex items-start gap-2 text-destructive">
            <ShieldAlert className="mt-0.5 size-5" aria-hidden />
            <div className="space-y-1">
              <h2 className="font-bold">ریستور {restoreTarget.id}</h2>
              <p className="text-xs">
                دیتابیس فعلی و رسانه‌ها با این بکاپ جایگزین می‌شوند. قبل از اجرا یک بکاپ ایمنی
                خودکار گرفته می‌شود. برای تأیید عبارت <span dir="ltr">RESTORE</span> را وارد کنید.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={restoreText}
              onChange={(event) => setRestoreText(event.target.value)}
              placeholder="RESTORE"
              dir="ltr"
              className="max-w-48"
              aria-label="تأیید ریستور"
            />
            <Button
              variant="destructive"
              onClick={restore}
              disabled={restoreText !== 'RESTORE' || busy !== null}
            >
              {busy === `restore:${restoreTarget.id}` ? 'در حال ریستور…' : 'تأیید ریستور'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setRestoreTarget(null);
                setRestoreText('');
              }}
            >
              انصراف
            </Button>
          </div>
        </Card>
      ) : null}

      {items === null ? (
        <Skeleton className="h-40 rounded-surface" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Database}
          title="هنوز بکاپی وجود ندارد"
          description="با دکمه‌ی «ساخت بکاپ» اولین آرشیو کامل را بسازید."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>شناسه</TableHead>
              <TableHead>تاریخ</TableHead>
              <TableHead>حجم</TableHead>
              <TableHead>منبع</TableHead>
              <TableHead>checksum</TableHead>
              <TableHead>عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="max-w-56 truncate text-xs" dir="ltr" title={item.id}>
                  {item.id}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs">
                  {new Date(item.createdAt).toLocaleString('fa-IR')}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs">
                  {formatBytes(item.size)}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {item.sources.map((source) => (
                      <Badge key={source} variant={source === 'drive' ? 'brand' : 'secondary'}>
                        {SOURCE_LABELS[source]}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={item.hasChecksum ? 'success' : 'warning'}>
                    {item.hasChecksum ? 'دارد' : 'ندارد'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => download(item)}
                      disabled={busy !== null}
                      aria-label={`دانلود ${item.id}`}
                    >
                      <Download className="size-4" aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setRestoreTarget(item);
                        setRestoreText('');
                      }}
                      disabled={busy !== null}
                      aria-label={`ریستور ${item.id}`}
                    >
                      <RotateCcw className="size-4" aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(item)}
                      disabled={busy !== null}
                      aria-label={`حذف ${item.id}`}
                    >
                      <Trash2 className="size-4 text-destructive" aria-hidden />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  title,
  value,
  hint,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="space-y-1 p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-4" aria-hidden />
        {title}
      </div>
      <p className="text-lg font-bold">{value}</p>
      <p className="truncate text-xs text-muted-foreground" dir="ltr" title={hint}>
        {hint}
      </p>
    </Card>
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
      <h1 className="text-xl font-bold">دسترسی ندارید</h1>
      <p className="text-sm text-muted-foreground">این بخش فقط برای مدیران پلتفرم است.</p>
      <Link href="/dashboard" className={buttonClasses('outline', 'md')}>
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
