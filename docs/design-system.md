# سیستم طراحی سایت

تمام رابط کاربری `apps/web` بر پایه‌ی **VibeFarsi** و تم **گرافیت** ساخته
می‌شود. این سند مرجع سریع است؛ قواعد الزامی در `apps/web/AGENTS.md` آمده و
به‌صورت خودکار برای هر کار در آن پوشه اعمال می‌شود.

## منبع

- قواعد طراحی: `get_design_rules` از <https://vibefarsi.ir/mcp>
- تم پیش‌فرض: `get_theme` → `graphite`
- کامپوننت‌ها: `search_registry` و `get_component`
- صفحه‌ی کامل: `scaffold_page`

سرور MCP با `codex mcp add vibefarsi --url https://vibefarsi.ir/mcp` ثبت شده
است. اگر ابزار در نشست نبود، با `curl` به همان آدرس و پارس خطوط `data: `
خروجی SSE را بخوان (نمونه در `apps/web/AGENTS.md`).

## توکن‌ها

تعریف تم در `apps/web/src/app/globals.css` است؛ نگاشت Tailwind با
`@theme inline` انجام می‌شود. رنگ‌ها: `background`, `foreground`, `card`,
`popover`, `primary`, `secondary`, `muted`, `muted-foreground`, `accent`,
`destructive`, `success`, `warning`, `border`, `input`, `ring`, `brand`,
`brand-foreground`. زبان طراحی: `rounded-control/field/surface/overlay`،
`border-line`، `shadow-control/surface/overlay`، `duration-(--motion)`،
`ease-motion`، `font-display`.

نام‌های قدیمی `bg-surface`/`bg-surface-muted` هنوز به `card`/`secondary`
نگاشت شده‌اند و کلاس `.card-surface` معادل بصری کامپوننت `Card` است؛ برای
کد تازه از خود کامپوننت‌های `components/ui/` استفاده کنید.

## ساختار

- `apps/web/src/components/ui/` — کامپوننت‌های پایه‌ی بومی‌شده
  (`button`, `input`, `card`, `badge`, `alert`, `empty-state`, `skeleton`).
- `apps/web/src/lib/utils.ts` — `cn`, `fa`, `en`, `faNumber`, `formatToman`,
  `faPercent`, `faDecimal`, `timeAgo`, `dayBucket`.
- `apps/web/src/lib/banking.ts` — نرمال‌سازی کارت/شبا و تشخیص بانک.
- `apps/web/src/app/globals.css` — تم گرافیت + نسخه‌ی روشن + قواعد پایه.
- فونت: `apps/web/src/app/fonts/Vazirmatn-Variable.woff2` با `next/font/local`.

## چک‌لیست هر طراحی

1. `get_design_rules` را بگیر و اگر صفحه تازه است `scaffold_page` بزن.
2. کامپوننت لازم را از رجیستری کپی و در `components/ui/` بومی کن (بدون
   وابستگی npm جدید؛ فقط `lucide-react`).
3. فقط از توکن‌ها، ویژگی‌های منطقی RTL و اعداد فارسی استفاده کن.
4. حالت خالی/خطا/بارگذاری را با `EmptyState`، `Alert` و `Skeleton` بنویس.
5. `typecheck`، `eslint` و در صورت نیاز `build` را اجرا کن.
