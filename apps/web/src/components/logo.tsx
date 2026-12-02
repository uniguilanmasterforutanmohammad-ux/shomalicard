import Link from 'next/link';
import { MapPin } from 'lucide-react';

export function Logo() {
  return (
    <Link href="/" className="focus-ring flex items-center gap-2 rounded-control">
      <span className="grid size-9 place-items-center rounded-control bg-brand text-brand-foreground">
        <MapPin className="size-5" strokeWidth={2} aria-hidden />
      </span>
      <span className="text-base font-bold">شمالی‌کارد</span>
    </Link>
  );
}
