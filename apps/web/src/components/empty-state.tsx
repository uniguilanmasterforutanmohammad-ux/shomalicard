import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { EmptyState as BaseEmptyState } from '@/components/ui/empty-state';
import { buttonClasses } from '@/components/ui/button';

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <BaseEmptyState
      icon={Sparkles}
      title={title}
      description={description}
      action={
        actionHref && actionLabel ? (
          <Link href={actionHref} className={buttonClasses('default', 'md')}>
            {actionLabel}
          </Link>
        ) : undefined
      }
    />
  );
}
