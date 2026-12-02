const DIACRITICS = /[\u0300-\u036f]/g;
const MAX_SLUG_LENGTH = 80;

/**
 * Builds a URL-safe slug while preserving Persian/Arabic letters and digits.
 * Returns an empty string when the input has no usable characters.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(DIACRITICS, '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');
}

export function withSlugSuffix(base: string, suffix: string): string {
  const trimmed = base.slice(0, MAX_SLUG_LENGTH - suffix.length - 1).replace(/-+$/g, '');
  return `${trimmed || 'business'}-${suffix}`;
}
