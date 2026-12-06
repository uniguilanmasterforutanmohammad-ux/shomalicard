'use client';

import { useState } from 'react';
import { Check, Copy, MessageCircle, Send, Share2 } from 'lucide-react';

const buttonClass =
  'focus-ring inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground';

export function ShareCard({ url, qrDataUrl }: { url: string; qrDataUrl: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // clipboard may be unavailable; ignore
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'کارت ویزیت', url });
        return;
      } catch {
        // user cancelled or unsupported; fall back to copy
      }
    }
    await copy();
  }

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(url)}`;
  const telegram = `https://t.me/share/url?url=${encodeURIComponent(url)}`;

  return (
    <div className="border-t border-border p-6">
      <h2 className="mb-3 text-sm font-bold">اشتراک‌گذاری</h2>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-col items-center gap-2">
          <img
            src={qrDataUrl}
            alt="کد QR کارت ویزیت"
            width={144}
            height={144}
            className="size-36 rounded-control border border-border bg-white p-1.5"
          />
          <span className="text-[11px] text-muted-foreground">اسکن برای بازکردن کارت</span>
        </div>
        <div className="flex flex-1 flex-wrap gap-2">
          <button type="button" onClick={nativeShare} className={buttonClass}>
            <Share2 className="size-4" aria-hidden />
            اشتراک‌گذاری
          </button>
          <button type="button" onClick={copy} className={buttonClass} aria-live="polite">
            {copied ? (
              <Check className="size-4 text-success" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            {copied ? 'کپی شد' : 'کپی لینک'}
          </button>
          <a href={whatsapp} target="_blank" rel="noreferrer" className={buttonClass}>
            <MessageCircle className="size-4" aria-hidden />
            واتساپ
          </a>
          <a href={telegram} target="_blank" rel="noreferrer" className={buttonClass}>
            <Send className="size-4" aria-hidden />
            تلگرام
          </a>
        </div>
      </div>
    </div>
  );
}
