import { describe, expect, it } from 'vitest';
import { isSafeLinkUrl } from './safe-link-url';

describe('isSafeLinkUrl', () => {
  it('accepts http(s) URLs and bare domains for social links', () => {
    expect(isSafeLinkUrl('https://instagram.com/example', 'instagram')).toBe(true);
    expect(isSafeLinkUrl('instagram.com/example', 'instagram')).toBe(true);
    expect(isSafeLinkUrl('http://example.com', 'website')).toBe(true);
  });

  it('rejects dangerous or non-http schemes', () => {
    expect(isSafeLinkUrl('javascript:alert(1)', 'website')).toBe(false);
    expect(isSafeLinkUrl('data:text/html,<script>alert(1)</script>', 'website')).toBe(false);
    expect(isSafeLinkUrl('file:///etc/passwd', 'website')).toBe(false);
    expect(isSafeLinkUrl('//evil.example', 'website')).toBe(false);
  });

  it('accepts email and phone values with or without their scheme', () => {
    expect(isSafeLinkUrl('name@example.com', 'email')).toBe(true);
    expect(isSafeLinkUrl('mailto:name@example.com', 'email')).toBe(true);
    expect(isSafeLinkUrl('09123456789', 'phone')).toBe(true);
    expect(isSafeLinkUrl('tel:+989123456789', 'phone')).toBe(true);
    expect(isSafeLinkUrl('javascript:alert(1)', 'email')).toBe(false);
  });
});
