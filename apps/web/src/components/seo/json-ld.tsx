/**
 * داده‌های ساختاریافته‌ی schema.org را داخل صفحه تزریق می‌کند.
 * محتوای JSON از داده‌ی خودمان ساخته می‌شود؛ `<` برای جلوگیری از تزریق
 * در صورت ورود متن کاربر escape می‌شود.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
