import { describe, expect, it } from 'vitest';
import { slugify, withSlugSuffix } from './slug';

describe('slug utilities', () => {
  it('normalizes latin text and separators', () => {
    expect(slugify('  Café  Shomal!  ')).toBe('cafe-shomal');
  });

  it('keeps Persian letters and digits', () => {
    expect(slugify('کافه شمالی ۲')).toBe('کافه-شمالی-۲');
  });

  it('returns an empty string for unusable input', () => {
    expect(slugify('!!!')).toBe('');
  });

  it('adds a suffix without exceeding the maximum length', () => {
    const slug = withSlugSuffix('a'.repeat(100), 'abc123');
    expect(slug.endsWith('-abc123')).toBe(true);
    expect(slug.length).toBeLessThanOrEqual(80);
  });
});
