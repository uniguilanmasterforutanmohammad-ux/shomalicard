'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, RefreshCw, Save, Trash2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { faNumber } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  AdminInquiryResult,
  AdminInquiryService,
  AdminVerificationConfig,
  VerificationType,
} from '@/lib/types';

const TYPE_LABELS: Record<VerificationType, string> = {
  WHITE_TICK: 'تیک سفید',
  BLUE_TICK: 'تیک آبی',
};

export default function AdminInquiriesPage() {
  const [services, setServices] = useState<AdminInquiryService[] | null>(null);
  const [configs, setConfigs] = useState<AdminVerificationConfig[] | null>(null);
  const [results, setResults] = useState<AdminInquiryResult[] | null>(null);
  const [draftConfigs, setDraftConfigs] = useState<Record<string, string[]>>({});
  const [retryLimits, setRetryLimits] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [serviceList, configList, resultList] = await Promise.all([
      api.adminInquiryServices(),
      api.adminVerificationConfigs(),
      api.adminInquiryResults(),
    ]);
    setServices(serviceList);
    setConfigs(configList);
    setResults(resultList);
    setPrices(Object.fromEntries(serviceList.map((item) => [item.id, String(item.priceToman)])));
    setRetryLimits(
      Object.fromEntries(configList.map((config) => [config.type, String(config.maxRetries)])),
    );
    setDraftConfigs(
      Object.fromEntries(
        configList.map((config) => [
          config.type,
          config.steps.map((step) => step.inquiryServiceId),
        ]),
      ),
    );
  }, []);

  useEffect(() => {
    load().catch((err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'دریافت اطلاعات استعلام‌ها ناموفق بود.');
    });
  }, [load]);

  const serviceMap = useMemo(
    () => new Map((services ?? []).map((service) => [service.id, service])),
    [services],
  );

  async function savePrice(service: AdminInquiryService) {
    const raw = prices[service.id];
    const priceToman = Number(raw);
    if (!Number.isFinite(priceToman) || priceToman < 0) {
      setError('قیمت باید عددی نامنفی باشد.');
      return;
    }
    setSavingId(service.id);
    setError(null);
    try {
      const updated = await api.adminUpdateInquiryService(service.id, { priceToman });
      setServices((prev) =>
        prev ? prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)) : prev,
      );
      setNotice(`قیمت «${service.title}» ذخیره شد.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ذخیره قیمت ناموفق بود.');
    } finally {
      setSavingId(null);
    }
  }

  async function toggleActive(service: AdminInquiryService) {
    setSavingId(service.id);
    try {
      const updated = await api.adminUpdateInquiryService(service.id, {
        isActive: !service.isActive,
      });
      setServices((prev) =>
        prev ? prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)) : prev,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تغییر وضعیت ناموفق بود.');
    } finally {
      setSavingId(null);
    }
  }

  async function sync() {
    setSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.adminSyncInquiries();
      setNotice(
        `همگام‌سازی انجام شد — ایجاد: ${faNumber(result.created)}، به‌روزرسانی: ${faNumber(
          result.updated,
        )}، ناموفق: ${faNumber(result.failed)}`,
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'همگام‌سازی ناموفق بود.');
    } finally {
      setSyncing(false);
    }
  }

  function moveStep(type: VerificationType, index: number, direction: -1 | 1) {
    setDraftConfigs((prev) => {
      const list = [...(prev[type] ?? [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, [type]: list };
    });
  }

  function removeStep(type: VerificationType, index: number) {
    setDraftConfigs((prev) => ({
      ...prev,
      [type]: (prev[type] ?? []).filter((_, i) => i !== index),
    }));
  }

  function addStep(type: VerificationType, id: string) {
    if (!id) return;
    setDraftConfigs((prev) => ({ ...prev, [type]: [...(prev[type] ?? []), id] }));
  }

  async function saveConfig(config: AdminVerificationConfig) {
    const steps = draftConfigs[config.type] ?? [];
    const maxRetries = Number(retryLimits[config.type] ?? config.maxRetries);
    if (!Number.isInteger(maxRetries) || maxRetries < 1 || maxRetries > 20) {
      setError('حداکثر تلاش مجدد باید عددی بین ۱ تا ۲۰ باشد.');
      return;
    }
    setSavingConfig(config.type);
    setError(null);
    try {
      const updated = await api.adminUpdateVerificationConfig(config.type, {
        maxRetries,
        steps: steps.map((inquiryServiceId, index) => ({ inquiryServiceId, sortOrder: index })),
      });
      setConfigs(updated);
      setNotice(`مراحل ${TYPE_LABELS[config.type]} ذخیره شد.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ذخیره مراحل ناموفق بود.');
    } finally {
      setSavingConfig(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">استعلام‌ها و احراز هویت</h1>
          <p className="text-sm text-muted-foreground">
            قیمت هر استعلام را تعیین کنید، محصول پی‌پینگ بسازید و مراحل تیک سفید/آبی را بچینید.
          </p>
        </div>
        <Button onClick={sync} disabled={syncing}>
          {syncing ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="size-4" aria-hidden />
          )}
          همگام‌سازی با پی‌پینگ
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}
      {notice ? (
        <Alert variant="success" title="انجام شد">
          {notice}
        </Alert>
      ) : null}

      <Card className="space-y-4 p-5">
        <h2 className="font-bold">فهرست استعلام‌ها</h2>
        {!services ? (
          <Skeleton className="h-40" />
        ) : (
          <DataTable
            rows={services.map((service) => ({
              id: service.id,
              title: service.title,
              provider: service.provider === 'API_IR' ? 'API.ir' : 'زحل',
              code: service.code,
              price: service.priceToman,
              active: service.isActive,
              productCode: service.productCode,
              service,
            }))}
            rowKey={(row) => row.id}
            pageSize={12}
            searchKeys={['title', 'provider', 'code']}
            searchPlaceholder="جست‌وجوی استعلام…"
            columns={[
              { key: 'title', header: 'استعلام' },
              { key: 'provider', header: 'سرویس' },
              {
                key: 'code',
                header: 'کد',
                cell: (row) => (
                  <bdi dir="ltr" className="text-xs text-muted-foreground">
                    {row.code}
                  </bdi>
                ),
              },
              {
                key: 'price',
                header: 'قیمت (تومان)',
                numeric: true,
                cell: (row) => (
                  <div className="flex items-center gap-1.5">
                    <Input
                      dir="ltr"
                      className="h-9 w-28"
                      value={prices[row.id] ?? ''}
                      onChange={(event) =>
                        setPrices((prev) => ({ ...prev, [row.id]: event.target.value }))
                      }
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => savePrice(row.service)}
                      disabled={savingId === row.id}
                    >
                      {savingId === row.id ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                      ) : (
                        <Save className="size-3.5" aria-hidden />
                      )}
                    </Button>
                  </div>
                ),
              },
              {
                key: 'active',
                header: 'فعال',
                cell: (row) => (
                  <label className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={row.active}
                      onChange={() => toggleActive(row.service)}
                      className="size-4 accent-[var(--brand)]"
                    />
                    {row.active ? 'فعال' : 'غیرفعال'}
                  </label>
                ),
              },
              {
                key: 'productCode',
                header: 'محصول پی‌پینگ',
                cell: (row) =>
                  row.productCode ? (
                    <Badge variant="success">متصل</Badge>
                  ) : row.price > 0 ? (
                    <Badge variant="warning">نیاز به همگام‌سازی</Badge>
                  ) : (
                    <Badge variant="secondary">بدون قیمت</Badge>
                  ),
              },
            ]}
          />
        )}
      </Card>

      {!configs ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {configs.map((config) => {
            const draft = draftConfigs[config.type] ?? [];
            return (
              <Card key={config.type} className="space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold">مراحل {TYPE_LABELS[config.type]}</h2>
                  <Badge variant={config.isActive ? 'success' : 'secondary'}>
                    {config.isActive ? 'فعال' : 'غیرفعال'}
                  </Badge>
                </div>
                {draft.length === 0 ? (
                  <p className="text-sm text-muted-foreground">هنوز مرحله‌ای انتخاب نشده است.</p>
                ) : (
                  <ol className="space-y-2">
                    {draft.map((id, index) => {
                      const service = serviceMap.get(id);
                      return (
                        <li
                          key={`${id}-${index}`}
                          className="flex items-center justify-between gap-2 rounded-control border border-border px-3 py-2 text-sm"
                        >
                          <span className="min-w-0 truncate">
                            {faNumber(index + 1)}. {service?.title ?? 'استعلام حذف‌شده'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8"
                              onClick={() => moveStep(config.type, index, -1)}
                              aria-label="بالا"
                            >
                              <ArrowUp className="size-4" aria-hidden />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8"
                              onClick={() => moveStep(config.type, index, 1)}
                              aria-label="پایین"
                            >
                              <ArrowDown className="size-4" aria-hidden />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 text-destructive"
                              onClick={() => removeStep(config.type, index)}
                              aria-label="حذف"
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
                <select
                  className="h-11 w-full rounded-field border border-input bg-field px-3 text-sm"
                  value=""
                  onChange={(event) => addStep(config.type, event.target.value)}
                >
                  <option value="">افزودن استعلام…</option>
                  {(services ?? [])
                    .filter((service) => !draft.includes(service.id))
                    .map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.title} ({service.provider === 'API_IR' ? 'API.ir' : 'زحل'})
                      </option>
                    ))}
                </select>
                <label className="flex items-center justify-between gap-2 rounded-control border border-border px-3 py-2 text-sm">
                  <span className="text-muted-foreground">حداکثر تلاش مجدد پس از خطا</span>
                  <Input
                    dir="ltr"
                    className="h-9 w-20"
                    inputMode="numeric"
                    value={retryLimits[config.type] ?? String(config.maxRetries)}
                    onChange={(event) =>
                      setRetryLimits((prev) => ({ ...prev, [config.type]: event.target.value }))
                    }
                  />
                </label>
                <Button
                  className="w-full"
                  onClick={() => saveConfig(config)}
                  disabled={savingConfig === config.type}
                >
                  {savingConfig === config.type ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Save className="size-4" aria-hidden />
                  )}
                  ذخیره مراحل
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-bold">لاگ استعلام‌ها</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            هر تلاش استعلام کاربران همراه با اطلاعات ارسالی و پاسخ سامانه در اینجا ثبت می‌شود.
          </p>
        </div>
        {!results ? (
          <Skeleton className="h-40" />
        ) : (
          <DataTable
            rows={results.map((row) => ({
              id: row.id,
              user: row.user.displayName ?? row.user.phone ?? row.user.email ?? 'کاربر',
              title: row.title,
              provider: row.provider === 'API_IR' ? 'API.ir' : 'زحل',
              status: row.success ? 'موفق' : 'ناموفق',
              attempt: row.attempt,
              date: new Date(row.createdAt).toLocaleDateString('fa-IR'),
              input: row.input,
              result: row.result,
            }))}
            rowKey={(row) => row.id}
            pageSize={10}
            searchKeys={['user', 'title', 'provider', 'status']}
            searchPlaceholder="جست‌وجوی کاربر یا استعلام…"
            columns={[
              { key: 'user', header: 'کاربر' },
              { key: 'title', header: 'استعلام' },
              { key: 'provider', header: 'سرویس' },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => (
                  <Badge variant={row.status === 'موفق' ? 'success' : 'destructive'}>
                    {row.status}
                  </Badge>
                ),
              },
              {
                key: 'attempt',
                header: 'تلاش',
                numeric: true,
                cell: (row) => faNumber(row.attempt),
              },
              { key: 'date', header: 'تاریخ' },
              {
                key: 'input',
                header: 'اطلاعات ارسالی',
                cell: (row) => <JsonCell value={row.input} />,
              },
              {
                key: 'result',
                header: 'پاسخ سامانه',
                cell: (row) => <JsonCell value={row.result} />,
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}

function JsonCell({ value }: { value: unknown }) {
  const text =
    value === null || value === undefined
      ? '—'
      : typeof value === 'string'
        ? value
        : JSON.stringify(value);
  return (
    <details className="max-w-56 text-xs">
      <summary className="cursor-pointer text-muted-foreground">نمایش</summary>
      <pre
        dir="ltr"
        className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all text-[11px] leading-5"
      >
        {text}
      </pre>
    </details>
  );
}
