import Link from 'next/link';
import { LiveChatPanel } from '@/components/live-chat-panel';
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'گفتگوی زنده با پشتیبانی',
  robots: { index: false, follow: false },
};

export default function ChatPage() {
  return (
    <div className="space-y-4">
      <header className="space-y-2">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="size-4" aria-hidden /> بازگشت به داشبورد
        </Link>
        <h1 className="text-2xl font-extrabold">گفتگوی زنده با پشتیبانی</h1>
        <p className="text-sm text-muted-foreground">
          این گفتگو زنده و بلادرنگ است. برای موضوعات نیازمند پیگیری رسمی، از{' '}
          <Link href="/support" className="text-brand hover:text-brand">
            سیستم تیکت
          </Link>{' '}
          استفاده کنید.
        </p>
      </header>

      <div className="card-surface overflow-hidden">
        <LiveChatPanel showArchive heightClass="h-[60vh] min-h-[420px]" />
      </div>
    </div>
  );
}
