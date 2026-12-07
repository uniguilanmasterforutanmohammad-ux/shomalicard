import type { ReactNode } from 'react';

export type LinkType =
  | 'website'
  | 'telegram'
  | 'whatsapp'
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'youtube'
  | 'aparat'
  | 'email'
  | 'phone';

export interface LinkTypeMeta {
  id: LinkType;
  label: string;
  placeholder: string;
}

export const LINK_TYPES: LinkTypeMeta[] = [
  { id: 'website', label: 'وب‌سایت', placeholder: 'https://example.com' },
  { id: 'telegram', label: 'تلگرام', placeholder: 'https://t.me/username' },
  { id: 'whatsapp', label: 'واتساپ', placeholder: 'https://wa.me/98912…' },
  { id: 'instagram', label: 'اینستاگرام', placeholder: 'https://instagram.com/username' },
  { id: 'facebook', label: 'فیسبوک', placeholder: 'https://facebook.com/page' },
  { id: 'linkedin', label: 'لینکدین', placeholder: 'https://linkedin.com/in/username' },
  { id: 'youtube', label: 'یوتیوب', placeholder: 'https://youtube.com/@channel' },
  { id: 'aparat', label: 'آپارات', placeholder: 'https://aparat.com/username' },
  { id: 'email', label: 'ایمیل', placeholder: 'name@example.com' },
  { id: 'phone', label: 'تلفن', placeholder: '09123456789' },
];

export const LINK_TYPE_IDS = LINK_TYPES.map((item) => item.id);

export function linkTypeMeta(type: string | null | undefined): LinkTypeMeta | null {
  if (!type) return null;
  return LINK_TYPES.find((item) => item.id === type) ?? null;
}

export function linkHref(type: string | null | undefined, url: string): string {
  const value = url.trim();
  if (!value) return '#';
  if (type === 'email' && !/^mailto:/i.test(value)) return `mailto:${value}`;
  if (type === 'phone' && !/^tel:/i.test(value)) return `tel:${value.replace(/\s/g, '')}`;
  if (type === 'whatsapp' && !/^[a-z][a-z0-9+.-]*:/i.test(value) && !/[a-z]/i.test(value)) {
    const digits = value.replace(/\D/g, '');
    if (digits.length >= 8) return `https://wa.me/${digits}`;
  }
  if (value.startsWith('//') || value.startsWith('/')) return '#';
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    const scheme = value.slice(0, value.indexOf(':') + 1).toLowerCase();
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(scheme) ? value : '#';
  }
  return `https://${value}`;
}

const ICON_PATHS: Record<LinkType, ReactNode> = {
  website: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
    </>
  ),
  telegram: <path d="M21 4 3 11l5 2 2 6 3-4 5 3 3-14Z" />,
  whatsapp: (
    <>
      <path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5Z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-1.8-1.3-2.3-2.3l1-1-1-2L9 9.5Z" />
    </>
  ),
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="5" />
      <circle cx="12" cy="12" r="3.5" />
      <circle cx="17" cy="7" r="0.6" fill="currentColor" stroke="none" />
    </>
  ),
  facebook: <path d="M14 8h2V4h-2a4 4 0 0 0-4 4v2H8v4h2v6h4v-6h2.5l.5-4H14V8.5c0-.3.2-.5.5-.5Z" />,
  linkedin: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 10v6M8 7.5v.01M12 16v-3.5a2 2 0 0 1 4 0V16" />
    </>
  ),
  youtube: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="3" />
      <path d="m11 9.5 4 2.5-4 2.5v-5Z" />
    </>
  ),
  aparat: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 8.5 5 3.5-5 3.5v-7Z" />
    </>
  ),
  email: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  phone: (
    <path d="M6 3h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.2 2 2 0 0 1 6 3Z" />
  ),
};

export function SocialIcon({ type, className }: { type: string; className?: string }) {
  const meta = linkTypeMeta(type);
  const icon = meta ? ICON_PATHS[meta.id] : ICON_PATHS.website;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {icon}
    </svg>
  );
}
