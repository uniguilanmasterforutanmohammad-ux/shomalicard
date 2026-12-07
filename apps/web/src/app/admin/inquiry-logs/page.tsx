'use client';

import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { faNumber } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { AdminInquiryResult } from '@/lib/types';

export default function AdminInquiryLogsPage() {
  const [results, setResults] = useState<AdminInquiryResult[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setResults(await api.adminInquiryResults(search));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'دریافت لاگ استعلام‌ها ناموفق بود.');
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  function applySearch(event: FormEvent) {
    event.preventDefault();
    void load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ScrollText className="size-6 text-brand" aria-hidden />
        <div>
          <h1 className="text-xl font-extrabold">لاگ استعلام‌ها</h1>
          <p className="text-sm text-muted-foreground">
            هر تلاش استعلام کاربران همراه با اطلاعات ارسالی و پاسخ سامانه در اینجا ثبت می‌شود.
          </p>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}

      <form onSubmit={applySearch} className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="جست‌وجو با شماره موبایل یا ایمیل کاربر"
          className="max-w-sm"
          dir="ltr"
        />
        <Button type="submit" variant="outline">
          <Search className="size-4" aria-hidden />
          جست‌وجو
        </Button>
      </form>

      <Card className="space-y-4 p-5">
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
            pageSize={15}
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
