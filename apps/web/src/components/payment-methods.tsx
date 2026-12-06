'use client';

import { CreditCard, Wallet } from 'lucide-react';
import { cn, formatToman } from '@/lib/utils';

export type PaymentMethod = 'wallet' | 'gateway';

interface Props {
  amountToman: number;
  walletBalance: number;
  walletEnabled?: boolean;
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
}

/**
 * RTL payment method picker inspired by vibefarsi's payment-methods block.
 * The wallet option is only selectable when its balance covers the amount.
 */
export function PaymentMethods({
  amountToman,
  walletBalance,
  walletEnabled = true,
  value,
  onChange,
}: Props) {
  const walletAvailable = walletEnabled && walletBalance >= amountToman;
  const active = value === 'wallet' && walletAvailable ? 'wallet' : 'gateway';

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-bold">روش پرداخت</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <MethodCard
          icon={Wallet}
          title="کیف پول"
          subtitle={
            walletEnabled ? `موجودی: ${formatToman(walletBalance)} تومان` : 'کیف پول غیرفعال است'
          }
          selected={active === 'wallet'}
          disabled={!walletAvailable}
          disabledReason={
            walletEnabled && walletBalance < amountToman ? 'موجودی کافی نیست' : undefined
          }
          onSelect={() => onChange('wallet')}
        />
        <MethodCard
          icon={CreditCard}
          title="درگاه بانکی"
          subtitle="پرداخت امن با کارت بانکی"
          selected={active === 'gateway'}
          onSelect={() => onChange('gateway')}
        />
      </div>
    </fieldset>
  );
}

function MethodCard({
  icon: Icon,
  title,
  subtitle,
  selected,
  disabled = false,
  disabledReason,
  onSelect,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  selected: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-3 rounded-control border p-3 text-start transition-colors',
        selected
          ? 'border-primary bg-primary/5'
          : 'border-input bg-field hover:border-foreground/20',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full',
          selected ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground',
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-muted-foreground">
          {disabled && disabledReason ? disabledReason : subtitle}
        </span>
      </span>
      <span
        className={cn(
          'grid size-4 shrink-0 place-items-center rounded-full border',
          selected ? 'border-primary' : 'border-input',
        )}
      >
        {selected ? <span className="size-2 rounded-full bg-primary" /> : null}
      </span>
    </button>
  );
}
