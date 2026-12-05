import Link from 'next/link';
import { ArrowRight, CreditCard } from 'lucide-react';
import { SubscriptionPanel } from '@/components/subscription-panel';

export default function SubscriptionPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" aria-hidden />
          بازگشت به داشبورد
        </Link>
        <div className="flex items-center gap-2">
          <CreditCard className="size-6 text-brand" aria-hidden />
          <div>
            <h1 className="text-2xl font-extrabold">طرح و اشتراک</h1>
            <p className="text-sm text-muted-foreground">
              طرح فعلی، ارتقا و تمدید اشتراک کسب‌وکارها
            </p>
          </div>
        </div>
      </header>
      <SubscriptionPanel />
    </div>
  );
}
