'use client';

import type { AnchorHTMLAttributes } from 'react';
import { api } from '@/lib/api';

export function TrackedContactLink({
  slug,
  onClick,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { slug: string }) {
  return (
    <a
      {...props}
      onClick={(event) => {
        void api.recordView(slug, 'CONTACT_CLICK').catch(() => undefined);
        onClick?.(event);
      }}
    >
      {children}
    </a>
  );
}
