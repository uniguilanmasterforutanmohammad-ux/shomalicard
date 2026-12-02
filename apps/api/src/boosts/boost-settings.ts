export const BOOST_SETTINGS_KEY = 'boostSettings';

export interface BoostSettings {
  ladder: { priceToman: number; durationDays: number };
  top: { pricePerDayToman: number; maxDays: number };
}

export const DEFAULT_BOOST_SETTINGS: BoostSettings = {
  ladder: { priceToman: 49_000, durationDays: 7 },
  top: { pricePerDayToman: 29_000, maxDays: 30 },
};

export function normalizeBoostSettings(value: unknown): BoostSettings {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const ladder =
    record.ladder && typeof record.ladder === 'object'
      ? (record.ladder as Record<string, unknown>)
      : {};
  const top =
    record.top && typeof record.top === 'object' ? (record.top as Record<string, unknown>) : {};

  return {
    ladder: {
      priceToman: nonNegative(ladder.priceToman, DEFAULT_BOOST_SETTINGS.ladder.priceToman),
      durationDays: positive(ladder.durationDays, DEFAULT_BOOST_SETTINGS.ladder.durationDays),
    },
    top: {
      pricePerDayToman: nonNegative(
        top.pricePerDayToman,
        DEFAULT_BOOST_SETTINGS.top.pricePerDayToman,
      ),
      maxDays: positive(top.maxDays, DEFAULT_BOOST_SETTINGS.top.maxDays),
    },
  };
}

function nonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : fallback;
}

function positive(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : fallback;
}
