'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeCheck, CreditCard, Loader2, Phone, Plus } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatToman } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PaymentMethods, type PaymentMethod } from '@/components/payment-methods';
import type {
  AccountAssetPrices,
  AccountAssets,
  AssetInquiryRecord,
  CheckoutResult,
  UserBankCardRecord,
  UserPhoneRecord,
} from '@/lib/types';

export function useAccountAssets() {
  const [assets, setAssets] = useState<AccountAssets | null>(null);
  const [prices, setPrices] = useState<AccountAssetPrices | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState<{ balanceToman: number; enabled: boolean } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [next, priceInfo] = await Promise.all([api.accountAssets(), api.accountAssetPrices()]);
      setAssets(next);
      setPrices(priceInfo);
      setError(null);
      return next;
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'دریافت اطلاعات ناموفق بود.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    api
      .walletOverview()
      .then((data) => {
        if (!cancelled) {
          setWallet({ balanceToman: data.balanceToman, enabled: data.settings.enabled });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  return { assets, prices, error, loading, refresh, wallet };
}

const INQUIRY_TERMINAL = new Set(['COMPLETED', 'FAILED']);

/**
 * Polls an asset inquiry until it reaches a terminal state. Used on pages that
 * must stay put (e.g. the business form) while payment happens in another tab.
 */
async function waitForInquiry(
  id: string,
  shouldStop: () => boolean,
): Promise<AssetInquiryRecord | null> {
  for (let attempt = 0; attempt < 180; attempt += 1) {
    if (shouldStop()) return null;
    try {
      const record = await api.assetInquiry(id);
      if (INQUIRY_TERMINAL.has(record.status)) return record;
    } catch {
      // transient network error; keep polling
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return null;
}

function openPaymentTab(newTab: boolean): Window | null {
  return newTab ? window.open('about:blank', '_blank') : null;
}

async function beginCheckout(
  result: CheckoutResult,
  newTab: boolean,
  tab: Window | null,
): Promise<'done' | 'redirect'> {
  if (result.applied) {
    tab?.close();
    return 'done';
  }
  if (newTab) {
    if (tab) tab.location.href = result.gatewayUrl;
    else window.open(result.gatewayUrl, '_blank');
    return 'redirect';
  }
  window.location.assign(result.gatewayUrl);
  return 'redirect';
}

function priceLabel(price: number | null | undefined): string {
  if (price === null || price === undefined) return 'هزینه استعلام نامشخص است';
  if (price <= 0) return 'بدون هزینه';
  return `هزینه استعلام: ${formatToman(price)}`;
}

export function PhoneAssets({
  primaryPhone,
  newTab = false,
  onVerified,
  onSelect,
  selectedPhones = [],
}: {
  primaryPhone?: string | null;
  newTab?: boolean;
  onVerified?: (phone: string) => void;
  onSelect?: (phone: string) => void;
  selectedPhones?: string[];
}) {
  const { assets, prices, error, loading, refresh, wallet } = useAccountAssets();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [polling, setPolling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('wallet');
  const stopRef = useRef(false);

  async function finishInquiry(record: AssetInquiryRecord | null) {
    if (!record) {
      setFormError(
        'زمان انتظار برای نتیجه استعلام به پایان رسید. اگر پرداخت انجام شده، نتیجه در پروفایل نمایش داده می‌شود.',
      );
      return;
    }
    if (record.status === 'COMPLETED') {
      const normalized = phone.replace(/\D/g, '');
      let next = await refresh();
      let found = next?.phones.some((item) => item.phone === normalized) ?? false;
      if (!found) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        next = await refresh();
        found = next?.phones.some((item) => item.phone === normalized) ?? false;
      }
      if (!found) {
        setFormError(
          'شماره در استعلام تأیید شد اما در پروفایل نمایش داده نشد. لطفاً صفحه را دوباره باز کنید.',
        );
        return;
      }
      onVerified?.(normalized);
      setMessage('شماره تأیید و در پروفایل شما ذخیره شد.');
      setPhone('');
      setOpen(false);
    } else {
      setFormError(record.error ?? 'استعلام شماره ناموفق بود.');
    }
  }

  async function submit() {
    const tab = openPaymentTab(newTab && method === 'gateway');
    stopRef.current = false;
    setBusy(true);
    setFormError(null);
    setMessage(null);
    try {
      const result = await api.addAccountPhone(phone, method === 'wallet');
      if (result.applied) {
        tab?.close();
        if (result.inquiryId) {
          setPolling(true);
          const record = await waitForInquiry(result.inquiryId, () => stopRef.current);
          setPolling(false);
          await finishInquiry(record);
          return;
        }
        const next = await refresh();
        const normalized = phone.replace(/\D/g, '');
        if (next?.phones.some((item) => item.phone === normalized)) {
          onVerified?.(normalized);
          setMessage('شماره تأیید و در پروفایل شما ذخیره شد.');
          setPhone('');
          setOpen(false);
        } else {
          setFormError(
            'پرداخت انجام شد اما نتیجه استعلام هنوز آماده نیست. لطفاً چند لحظه بعد دوباره بررسی کنید.',
          );
        }
        return;
      }
      await beginCheckout(result, newTab, tab);
      if (result.inquiryId && newTab) {
        setPolling(true);
        const record = await waitForInquiry(result.inquiryId, () => stopRef.current);
        setPolling(false);
        await finishInquiry(record);
      } else {
        setMessage('پس از تکمیل پرداخت، شماره استعلام و در پروفایل ذخیره می‌شود.');
      }
    } catch (submitError) {
      tab?.close();
      setFormError(submitError instanceof ApiError ? submitError.message : 'ثبت شماره ناموفق بود.');
    } finally {
      setBusy(false);
      setPolling(false);
    }
  }

  const phones = assets?.phones ?? [];

  return (
    <div className="space-y-3 rounded-control border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Phone className="size-4 text-brand" aria-hidden />
            شماره‌های تماس
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            شماره اصلی همان شماره ورود شماست. شماره‌های دیگر باید با شاهکار تأیید شوند.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setOpen((value) => !value)}
          disabled={loading}
        >
          <Plus className="size-4" aria-hidden />
          افزودن شماره
        </Button>
      </div>

      {primaryPhone ? (
        <div className="flex items-center justify-between gap-2 rounded-control bg-secondary px-3 py-2 text-sm">
          <span dir="ltr">{primaryPhone}</span>
          <span className="flex items-center gap-2">
            <Badge variant="success">
              <BadgeCheck className="me-1 size-3.5" aria-hidden />
              شماره اصلی
            </Badge>
            {onSelect ? (
              <SelectPhoneButton
                selected={selectedPhones.includes(primaryPhone)}
                onClick={() => onSelect(primaryPhone)}
              />
            ) : null}
          </span>
        </div>
      ) : null}

      {phones.length > 0 ? (
        <ul className="space-y-2">
          {phones.map((item) => (
            <PhoneRow
              key={item.id}
              item={item}
              selected={selectedPhones.includes(item.phone)}
              onSelect={onSelect}
            />
          ))}
        </ul>
      ) : null}

      {open ? (
        <div className="space-y-2 rounded-control bg-secondary/50 p-3">
          <label className="block text-xs font-semibold">
            شماره موبایل جدید
            <input
              dir="ltr"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="09123456789"
              className="mt-1 w-full rounded-field border-line-field border-input bg-field px-3 py-2 text-sm outline-none"
            />
          </label>
          <p className="text-xs text-muted-foreground">{priceLabel(prices?.phone)}</p>
          {(prices?.phone ?? 0) > 0 ? (
            <PaymentMethods
              amountToman={prices?.phone ?? 0}
              walletBalance={wallet?.balanceToman ?? 0}
              walletEnabled={wallet?.enabled ?? false}
              value={method}
              onChange={setMethod}
            />
          ) : null}
          <Button size="sm" onClick={submit} disabled={busy || phone.trim().length < 10}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {busy ? 'در حال پرداخت و استعلام…' : 'ثبت و استعلام'}
          </Button>
        </div>
      ) : null}

      {polling ? (
        <Alert variant="info" title="در حال بررسی نتیجه استعلام…">
          <span className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            نتیجه استعلام به‌صورت خودکار همین‌جا نمایش داده می‌شود.
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="mt-2"
            onClick={() => {
              stopRef.current = true;
            }}
          >
            توقف انتظار
          </Button>
        </Alert>
      ) : null}

      {message ? <Alert variant="success" title={message} /> : null}
      {formError ? (
        <Alert variant="destructive" title="خطا">
          {formError}
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive" title="خطا">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}

function SelectPhoneButton({ selected, onClick }: { selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        selected
          ? 'focus-ring rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-bold text-brand'
          : 'focus-ring rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground'
      }
    >
      {selected ? 'انتخاب‌شده' : 'انتخاب'}
    </button>
  );
}

function PhoneRow({
  item,
  selected,
  onSelect,
}: {
  item: UserPhoneRecord;
  selected?: boolean;
  onSelect?: (phone: string) => void;
}) {
  return (
    <li
      className={
        selected
          ? 'flex items-center justify-between gap-2 rounded-control bg-brand/10 px-3 py-2 text-sm ring-1 ring-brand/30'
          : 'flex items-center justify-between gap-2 rounded-control bg-secondary px-3 py-2 text-sm'
      }
    >
      <span dir="ltr">{item.phone}</span>
      {onSelect ? (
        <SelectPhoneButton selected={Boolean(selected)} onClick={() => onSelect(item.phone)} />
      ) : (
        <Badge variant="success">
          <BadgeCheck className="me-1 size-3.5" aria-hidden />
          تأییدشده
        </Badge>
      )}
    </li>
  );
}

export function BankCardAssets({
  selectable = false,
  selectedId = null,
  onSelect,
  currentCard = null,
  newTab = false,
  enabled,
  onEnabledChange,
  onVerified,
}: {
  selectable?: boolean;
  selectedId?: string | null;
  onSelect?: (card: UserBankCardRecord | 'current' | null) => void;
  currentCard?: {
    cardNumber: string;
    bankName?: string | null;
    holderName?: string | null;
    sheba?: string | null;
  } | null;
  newTab?: boolean;
  enabled?: boolean;
  onEnabledChange?: (value: boolean) => void;
  onVerified?: () => void;
}) {
  const { assets, prices, error, loading, refresh, wallet } = useAccountAssets();
  const [open, setOpen] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [polling, setPolling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('wallet');
  const stopRef = useRef(false);

  async function finishInquiry(record: AssetInquiryRecord | null) {
    if (!record) {
      setFormError(
        'زمان انتظار برای نتیجه استعلام به پایان رسید. اگر پرداخت انجام شده، نتیجه در پروفایل نمایش داده می‌شود.',
      );
      return;
    }
    if (record.status === 'COMPLETED') {
      const normalized = cardNumber.replace(/\D/g, '');
      let next = await refresh();
      let created = next?.bankCards.find((card) => card.cardNumber === normalized);
      if (!created) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        next = await refresh();
        created = next?.bankCards.find((card) => card.cardNumber === normalized);
      }
      if (!created) {
        setFormError(
          'کارت در استعلام تأیید شد اما در پروفایل نمایش داده نشد. لطفاً صفحه را دوباره باز کنید.',
        );
        return;
      }
      if (selectable) onSelect?.(created);
      onVerified?.();
      setMessage('کارت تأیید و در پروفایل شما ذخیره شد.');
      setCardNumber('');
      setOpen(false);
    } else {
      setFormError(record.error ?? 'استعلام کارت ناموفق بود.');
    }
  }

  async function submit() {
    const tab = openPaymentTab(newTab && method === 'gateway');
    stopRef.current = false;
    setBusy(true);
    setFormError(null);
    setMessage(null);
    try {
      const result = await api.addAccountBankCard(cardNumber, method === 'wallet');
      if (result.applied) {
        tab?.close();
        if (result.inquiryId) {
          setPolling(true);
          const record = await waitForInquiry(result.inquiryId, () => stopRef.current);
          setPolling(false);
          await finishInquiry(record);
          return;
        }
        const next = await refresh();
        const normalized = cardNumber.replace(/\D/g, '');
        const created = next?.bankCards.find((card) => card.cardNumber === normalized);
        if (created) {
          if (selectable) onSelect?.(created);
          onVerified?.();
          setMessage('کارت تأیید و در پروفایل شما ذخیره شد.');
          setCardNumber('');
          setOpen(false);
        } else {
          setFormError(
            'پرداخت انجام شد اما نتیجه استعلام هنوز آماده نیست. لطفاً چند لحظه بعد دوباره بررسی کنید.',
          );
        }
        return;
      }
      await beginCheckout(result, newTab, tab);
      if (result.inquiryId && newTab) {
        setPolling(true);
        const record = await waitForInquiry(result.inquiryId, () => stopRef.current);
        setPolling(false);
        await finishInquiry(record);
      } else {
        setMessage('پس از تکمیل پرداخت، کارت استعلام و در پروفایل ذخیره می‌شود.');
      }
    } catch (submitError) {
      tab?.close();
      setFormError(submitError instanceof ApiError ? submitError.message : 'ثبت کارت ناموفق بود.');
    } finally {
      setBusy(false);
      setPolling(false);
    }
  }

  const cards = assets?.bankCards ?? [];
  const active = enabled ?? true;

  return (
    <div className="space-y-3 rounded-control border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <CreditCard className="size-4 text-brand" aria-hidden />
            افزودن شماره کارت بانکی
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            کارت باید با استعلام زحل تأیید و با نام هویتی شما مطابق باشد.
          </p>
        </div>
        {onEnabledChange ? (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => onEnabledChange(event.target.checked)}
              className="size-4 accent-brand"
            />
            نمایش در بیولینک
          </label>
        ) : null}
      </div>

      {active ? (
        <div className="space-y-3">
          {selectable ? (
            <label className="flex cursor-pointer items-start gap-2 rounded-control bg-secondary px-3 py-2 text-sm">
              <input
                type="radio"
                name="bank-card"
                checked={selectedId === null}
                onChange={() => onSelect?.(null)}
                className="mt-1 size-4 accent-brand"
              />
              <span className="min-w-0">
                <span className="block font-semibold">بدون شماره کارت بانکی</span>
                <span className="block text-xs text-muted-foreground">
                  هیچ کارتی در این کسب‌وکار نمایش داده نشود
                </span>
              </span>
            </label>
          ) : null}

          {selectable && currentCard ? (
            <label className="flex cursor-pointer items-start gap-2 rounded-control bg-secondary px-3 py-2 text-sm">
              <input
                type="radio"
                name="bank-card"
                checked={selectedId === 'current'}
                onChange={() => onSelect?.('current')}
                className="mt-1 size-4 accent-brand"
              />
              <span className="min-w-0">
                <span className="block font-semibold">کارت فعلی کسب‌وکار</span>
                <span dir="ltr" className="block text-xs text-muted-foreground">
                  {currentCard.cardNumber}
                </span>
              </span>
            </label>
          ) : null}

          {cards.length > 0 ? (
            <ul className="space-y-2">
              {cards.map((card) =>
                selectable ? (
                  <li key={card.id}>
                    <label className="flex cursor-pointer items-start gap-2 rounded-control bg-secondary px-3 py-2 text-sm">
                      <input
                        type="radio"
                        name="bank-card"
                        checked={selectedId === card.id}
                        onChange={() => onSelect?.(card)}
                        className="mt-1 size-4 accent-brand"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold" dir="ltr">
                          {formatCard(card.cardNumber)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {[card.bankName, card.holderName].filter(Boolean).join(' · ') ||
                            'کارت تأییدشده'}
                        </span>
                        {card.sheba ? (
                          <span dir="ltr" className="block text-[11px] text-muted-foreground">
                            {card.sheba}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                ) : (
                  <li key={card.id} className="rounded-control bg-secondary px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold" dir="ltr">
                        {formatCard(card.cardNumber)}
                      </span>
                      <Badge variant="success">
                        <BadgeCheck className="me-1 size-3.5" aria-hidden />
                        تأییدشده
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {[card.bankName, card.holderName].filter(Boolean).join(' · ') || '—'}
                    </p>
                    {card.sheba ? (
                      <p dir="ltr" className="text-[11px] text-muted-foreground">
                        {card.sheba}
                      </p>
                    ) : null}
                  </li>
                ),
              )}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              هنوز کارت تأییدشده‌ای ندارید. با دکمه زیر کارت جدید اضافه کنید.
            </p>
          )}

          <Button
            size="sm"
            variant="outline"
            onClick={() => setOpen((value) => !value)}
            disabled={loading}
          >
            <Plus className="size-4" aria-hidden />
            افزودن کارت جدید
          </Button>

          {open ? (
            <div className="space-y-2 rounded-control bg-secondary/50 p-3">
              <label className="block text-xs font-semibold">
                شماره کارت (۱۶ رقم)
                <input
                  dir="ltr"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(event) => setCardNumber(event.target.value)}
                  placeholder="6104 3312 3456 7890"
                  className="mt-1 w-full rounded-field border-line-field border-input bg-field px-3 py-2 text-sm outline-none"
                />
              </label>
              <p className="text-xs text-muted-foreground">{priceLabel(prices?.bankCard)}</p>
              {(prices?.bankCard ?? 0) > 0 ? (
                <PaymentMethods
                  amountToman={prices?.bankCard ?? 0}
                  walletBalance={wallet?.balanceToman ?? 0}
                  walletEnabled={wallet?.enabled ?? false}
                  value={method}
                  onChange={setMethod}
                />
              ) : null}
              <Button
                size="sm"
                onClick={submit}
                disabled={busy || cardNumber.replace(/\D/g, '').length !== 16}
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {busy ? 'در حال پرداخت و استعلام…' : 'ثبت و استعلام'}
              </Button>
            </div>
          ) : null}

          {polling ? (
            <Alert variant="info" title="در حال بررسی نتیجه استعلام…">
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                نتیجه استعلام به‌صورت خودکار همین‌جا نمایش داده می‌شود.
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="mt-2"
                onClick={() => {
                  stopRef.current = true;
                }}
              >
                توقف انتظار
              </Button>
            </Alert>
          ) : null}

          {message ? <Alert variant="success" title={message} /> : null}
          {formError ? (
            <Alert variant="destructive" title="خطا">
              {formError}
            </Alert>
          ) : null}
          {error ? (
            <Alert variant="destructive" title="خطا">
              {error}
            </Alert>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function formatCard(value: string): string {
  return value.replace(/(\d{4})(?=\d)/g, '$1 ');
}
