'use client';

import { useEffect } from 'react';
import { api } from '@/lib/api';

export function ViewTracker({
  slug,
  metric,
}: {
  slug: string;
  metric: 'CARD_VIEW' | 'BIOLINK_VIEW' | 'PROFILE_VIEW';
}) {
  useEffect(() => {
    void api.recordView(slug, metric).catch(() => undefined);
  }, [slug, metric]);

  return null;
}
