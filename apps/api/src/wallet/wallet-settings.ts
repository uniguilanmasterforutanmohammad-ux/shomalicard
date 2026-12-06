export const WALLET_SETTINGS_KEY = 'walletSettings';

export interface WalletSettings {
  enabled: boolean;
  minTopupToman: number;
  maxBalanceToman: number;
}

export const DEFAULT_WALLET_SETTINGS: WalletSettings = {
  enabled: true,
  minTopupToman: 10_000,
  maxBalanceToman: 50_000_000,
};

export function normalizeWalletSettings(value: unknown): WalletSettings {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const minTopupToman = nonNegative(record.minTopupToman, DEFAULT_WALLET_SETTINGS.minTopupToman);
  const maxBalanceToman = nonNegative(
    record.maxBalanceToman,
    DEFAULT_WALLET_SETTINGS.maxBalanceToman,
  );

  return {
    enabled: typeof record.enabled === 'boolean' ? record.enabled : DEFAULT_WALLET_SETTINGS.enabled,
    minTopupToman,
    maxBalanceToman: Math.max(maxBalanceToman, minTopupToman),
  };
}

function nonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : fallback;
}
