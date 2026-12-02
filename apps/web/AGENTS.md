# راهنمای طراحی وب (الزامی)

هر تغییر یا صفحه‌ی جدید در `apps/web` باید با مرجع **VibeFarsi** و همان
سیستم طراحی فعلی سایت (تم گرافیت) ساخته شود. این قواعد بر هر سلیقه‌ی شخصی
اولویت دارد.

## منبع حقیقت

- مستندات و قواعد: <https://vibefarsi.ir/docs> و <https://vibefarsi.ir/components>
- سیستم طراحی گرافیت: `get_theme` با نام `graphite` — همان بلوکی که در
  `apps/web/src/app/globals.css` نشسته است.
- کامپوننت‌ها هرگز به‌صورت وابستگی npm اضافه نمی‌شوند؛ از رجیستری
  کپی و داخل `apps/web/src/components/ui/` بومی می‌شوند (فقط `lucide-react`).

### فراخوانی MCP

سرور MCP با دستور زیر ثبت شده است:

```bash
codex mcp add vibefarsi --url https://vibefarsi.ir/mcp
```

اگر ابزارهای MCP در نشست در دسترس نبودند، با curl صدا بزن و خروجی SSE را
از خطوط `data: ` بخوان:

```bash
curl -sS -X POST "https://vibefarsi.ir/mcp" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_component","arguments":{"names":["button","input"],"includeDeps":true}}}'
```

ابزارها: `get_design_rules`، `search_registry`، `get_component`،
`get_theme`، `scaffold_page`. قبل از ساختن هر صفحه‌ی تازه یک‌بار
`get_design_rules` و برای تم `get_theme` را بگیر.

## قواعد غیرقابل‌مذاکره

- **راست‌به‌چپ:** فقط ویژگی‌های منطقی (`ms/me`، `ps/pe`، `start/end`،
  `text-start`). هرگز `left/right`، `ml-`، `pl-` یا `text-left`.
  آیکون‌های جهت‌دار در RTL برمی‌گردند («بعدی» با `ArrowLeft`).
- **فقط توکن:** رنگ/شعاع/سایه/مدت‌زمان از متغیرهای `globals.css`؛ هیچ هگز،
  `oklch`، `text-[15px]`، `p-[13px]` یا رنگ تازه‌ای در کامپوننت نیست.
- **اعداد فارسی:** ارقام قابل‌مشاهده `۰-۹`، جداکننده هزارگان «٬»، مبلغ با
  `formatToman`، درصد با `faPercent`، اعشار با `faDecimal`. مقادیر فرم،
  URL و شناسه‌ها لاتین می‌مانند.
- **تاریخ:** جلالی/شمسی؛ برچسب با `toLocaleDateString('fa-IR')` اشکالی ندارد
  ولی برای انتخابگر تاریخ از `lib/jalali.ts` استفاده کن.
- **فرم:** برچسب بالای فیلد، خطا زیر همان فیلد با `aria-invalid`، فیلدهای
  تلگرام/ایمیل/کد `dir="ltr"`، ارتفاع لمسی حداقل ۴۴px.
- **آیکون:** فقط `lucide-react`، هم‌ضخامت با متن مجاور؛ SVG دست‌ساز ممنوع
  (به‌جز آیکون برند شبکه‌های اجتماعی در `lib/link-types.tsx`).
- **متن:** همه‌ی متن‌های کاربر فارسی و مشخص؛ «Oops» و پیام انگلیسی ممنوع.
- **حرکت:** ۱۵۰–۳۰۰ms، احترام به `prefers-reduced-motion`، بدون انیمیشن
  `top/left/width`؛ در گرافیت فشردن = `scale(0.98)` و سایه‌ی سطح فقط
  هایلایت داخلی ۱px.
- **دسترس‌پذیری:** حلقه‌ی فوکوس دیده شود (`focus-ring` یا
  `focus-visible:ring-*`)، دکمه‌ی فقط-آیکون `aria-label` فارسی داشته باشد.

## کامپوننت‌های پایه

به‌جای کلاس‌های تکراری از این‌ها استفاده کن: `Button`/`buttonClasses`،
`Input`/`Field`/`Select`/`Textarea`، `Card`، `Badge`، `Alert`،
`EmptyState`، `Skeleton`. توابع فارسی از `@/lib/utils`.

پیش از تحویل: `pnpm --filter @shomalicard/web typecheck`،
`pnpm exec eslint apps/web/src` و در صورت نیاز
`pnpm --filter @shomalicard/web build` را اجرا کن.
