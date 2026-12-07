import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';

const HTTP_PROTOCOLS = new Set(['http:', 'https:']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s()-]{5,30}$/;

/**
 * Only allow links that are safe to place in an anchor href. Social links may
 * be bare domains (the UI prepends https://), while email/phone links may omit
 * their mailto:/tel: prefix. Any other scheme (javascript:, data:, file:, …)
 * is rejected.
 */
export function isSafeLinkUrl(value: unknown, type?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const raw = value.trim();
  if (!raw) return false;

  if (type === 'email') {
    return EMAIL_PATTERN.test(/^mailto:/i.test(raw) ? raw.slice(7) : raw);
  }

  if (type === 'phone') {
    return PHONE_PATTERN.test(/^tel:/i.test(raw) ? raw.slice(4) : raw);
  }

  if (raw.startsWith('//') || raw.startsWith('/')) return false;

  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    return HTTP_PROTOCOLS.has(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function IsSafeLinkUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: 'isSafeLinkUrl',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          const type = (args.object as { type?: string | null }).type;
          return isSafeLinkUrl(value, type);
        },
      },
    });
  };
}

export function IsHttpUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: 'isHttpUrl',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return isSafeLinkUrl(value, 'website');
        },
      },
    });
  };
}
