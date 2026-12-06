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

export interface LinkRule {
  /** Whether the owner may add this link type to their biolink. */
  register: boolean;
  /** Whether this link type is shown on the public page. */
  display: boolean;
}

export type LinkRules = Record<LinkType, LinkRule>;

export function defaultLinkRules(): LinkRules {
  return Object.fromEntries(
    LINK_TYPES.map((type) => [type, { register: true, display: true }]),
  ) as LinkRules;
}

/**
 * Normalizes a stored `linkRules` value. When it is missing, falls back to the
 * legacy `allowedLinkTypes` list (an empty list means every type is allowed).
 */
export function normalizeLinkRules(value: unknown, fallbackAllowed?: string[] | null): LinkRules {
  const rules = defaultLinkRules();
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    for (const type of LINK_TYPES) {
      const raw = record[type];
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const entry = raw as Record<string, unknown>;
        rules[type] = {
          register: typeof entry.register === 'boolean' ? entry.register : true,
          display: typeof entry.display === 'boolean' ? entry.display : true,
        };
      }
    }
    return rules;
  }
  if (fallbackAllowed && fallbackAllowed.length > 0) {
    for (const type of LINK_TYPES) {
      const allowed = fallbackAllowed.includes(type);
      rules[type] = { register: allowed, display: allowed };
    }
  }
  return rules;
}

/**
 * Link types the owner may register. `null` means every type is allowed, which
 * keeps the legacy "unrestricted" contract used by the business form.
 */
export function registerableLinkTypes(rules: LinkRules): string[] | null {
  const types = LINK_TYPES.filter((type) => rules[type].register);
  return types.length === LINK_TYPES.length ? null : types;
}
