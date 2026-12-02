export const LINK_TYPES = [
  'website',
  'telegram',
  'whatsapp',
  'instagram',
  'facebook',
  'linkedin',
  'youtube',
  'aparat',
  'email',
  'phone',
] as const;

export type LinkType = (typeof LINK_TYPES)[number];

const LINK_TYPE_SET: ReadonlySet<string> = new Set(LINK_TYPES);

export function isLinkType(value: unknown): value is LinkType {
  return typeof value === 'string' && LINK_TYPE_SET.has(value);
}
