# گزارش ممیزی امنیتی — shomalicard

تاریخ: ۲۰۲۶-۱۲-۰۷
مبنای بررسی: اسکیل رسمی OpenAI «security-best-practices» (نسخهٔ curated، Apache-2.0)
مراجع اعمال‌شده: `javascript-express-web-server-security.md`،
`javascript-typescript-nextjs-web-server-security.md`،
`javascript-typescript-react-web-frontend-security.md`،
`javascript-general-web-frontend-security.md`

## خلاصهٔ اجرایی

پشتهٔ پروژه: NestJS 12 روی Express 5 (API)، Prisma 6 + PostgreSQL 17،
Next.js 16 + React 19 (وب)، Nginx، MinIO (S3) و Redis.

به‌طور کلی وضعیت امنیتی پروژه خوب است: هیچ یافتهٔ Critical پیدا نشد.
یک یافتهٔ High (نسخهٔ قدیمی `nodemailer`)، سه یافتهٔ Medium و چند مورد Low/Info
شناسایی شد. کنترل‌های اصلی (احراز هویت OTP با HMAC و محدودیت تلاش، چرخش
refresh token با تشخیص استفادهٔ مجدد، کوکی HttpOnly، اعتبارسنجی سراسری ورودی،
CORS صریح، Helmet، نرخ‌محدودسازی، بررسی مالکیت منابع، presigned upload محدود
به پیشوند کسب‌وکار، تأیید سمت‌سرور پرداخت پی‌پینگ و اعتبارسنجی مسیر بکاپ)
به‌درستی پیاده‌سازی شده‌اند.

تنظیمات محیط production سرور (فقط خوانده شد، بدون تغییر):
`NODE_ENV=production`، `COOKIE_SECURE=true`، `AUDIT_LOG_ENABLED=true`،
Swagger خاموش، حالت پرداخت fake غیرفعال، و پورت‌های Postgres/Redis/MinIO
روی هاست منتشر نشده‌اند؛ رجیستری فقط روی loopback است.

> این گزارش هیچ تغییری روی سرور اعمال نکرده و استقرار انجام نشده است.

## وضعیت اصلاحات (۲۰۲۶-۱۲-۰۷)

- SEC-001 — اصلاح شد: ارتقاء `nodemailer` به `^10.6.4` و فعال‌سازی
  `disableFileAccess`/`disableUrlAccess` در ترانسپورت ایمیل.
- SEC-002 و SEC-003 — اصلاح شد: هدر `X-Frame-Options: DENY` و CSP پایه
  (`frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`)
  در `apps/web/next.config.ts`.
- SEC-004 — اصلاح شد: اعتبارسنجی سرور-side scheme لینک‌ها
  (`apps/api/src/common/validation/safe-link-url.ts`) و allowlist در
  `linkHref` سمت وب، همراه با تست واحد.
- SEC-005 — اصلاح شد: `AdminShell` کاربر غیر ADMIN را به `/dashboard` و
  کاربر بدون نشست را به `/auth` هدایت می‌کند.
- SEC-006 و SEC-007 — اصلاح شد: در production نبود `COOKIE_SECURE=true` یا
  `OTP_PEPPER` باعث خطای startup می‌شود.
- SEC-008 — اصلاح شد: دسترسی anonymous در MinIO به پیشوند `businesses/`
  محدود شد (پس از استقرار بعدی اعمال می‌شود).
- SEC-009 — اصلاح شد: CSP حتی با فعال بودن Swagger خاموش نمی‌شود و فقط
  `script-src`/`style-src` برای Swagger UI باز می‌شود.
- SEC-013 — اصلاح شد: فیلد `details` پاسخ خطا در production حذف می‌شود.
- SEC-010 — تغییر نکرد: دسترسی به رجیستری برای تأیید یک تگ معتبر MinIO
  مسدود بود؛ پین کردن تگ بدون تأیید می‌تواند استقرار را بشکند.
- SEC-011 — تغییر نکرد: تغییر bind پورت ۸۰۸۰ یا فایروال به تصمیم
  زیرساختی/CDN نیاز دارد و ممکن است دسترسی آروان‌کلود را قطع کند.
- SEC-012 — تغییر نکرد: نیازمند سیاست نگهداشت داده است؛ حذف خودکار لاگ
  ممیزی ممکن است با نیاز نگهداشت شواهد مالی/استعلام در تضاد باشد.

اعتبارسنجی: `typecheck` هر دو اپ، `lint` و ۱۵۱ تست API پاس شدند و
`pnpm audit --prod` هیچ آسیب‌پذیری شناخته‌شده‌ای گزارش نکرد. بیلد وب در این
محیط sandbox به‌دلیل خطای Turbopack در bind پورت (`Operation not permitted`)
اجرا نشد؛ این محدودیت محیط است و به تغییرات کد مربوط نیست.

---

## High

### SEC-001 — نسخهٔ قدیمی nodemailer با چند آسیب‌پذیری High

- مکان: `apps/api/package.json:35`
- شواهد: `"nodemailer": "^7.0.13"` و خروجی `pnpm audit --prod`:
  ۲۰ آسیب‌پذیری (۴ High، ۱۵ Moderate، ۱ Low) که همه مربوط به `nodemailer` هستند؛
  نسخهٔ وصله‌شدهٔ نهایی `>=10.1.4` است.
- نمونهٔ موارد High: خواندن فایل/SSRF از طریق گزینهٔ raw در پیام، DoS با
  address list ساختگی، و اعتبارسنجی نادرست گواهی TLS در OAuth2.
- اثر (یک جمله): نسخهٔ آسیب‌پذیر در مسیر ارسال ایمیل (OTP و اطلاع‌رسانی‌ها)
  اجرا می‌شود و در صورت نفوذ ورودی به گزینه‌های پیام یا SMTP مخرب می‌تواند به
  خواندن فایل/SSRF یا از کار انداختن سرویس منجر شود.
- ملاحظهٔ بهره‌برداری: محتوای ایمیل‌ها سمت سرور ساخته می‌شود و گیرنده از
  شناسهٔ اعتبارسنجی‌شده می‌آید، بنابراین بهره‌برداری عملی محدود است؛ اما
  ارتقاء نسخه لازم است.
- اصلاح پیشنهادی: ارتقاء `nodemailer` به `>=10.1.4` (major bump؛ نیازمند
  تأیید و تست ارسال ایمیل). تا زمان ارتقاء، `disableFileAccess` و
  `disableUrlAccess` در ترانسپورت صراحتاً true باشند.

---

## Medium

### SEC-002 — نبود Content-Security-Policy روی اپ وب

- مکان: `apps/web/next.config.ts:9-25`
- شواهد: هدرهای امنیتی شامل `X-Content-Type-Options`، `Referrer-Policy` و
  `Permissions-Policy` هستند اما هیچ `Content-Security-Policy` ست نمی‌شود.
  Helmet فقط روی API اعمال می‌شود (`apps/api/src/main.ts:26`) و CSP آن برای
  پاسخ‌های JSON است، نه صفحات Next.
- اثر: در صورت بروز هر XSS (حتی از یک وابستگی یا رندر آیندهٔ HTML)، اسکریپت
  مهاجم بدون محدودیت اجرا می‌شود؛ لایهٔ دفاعی دوم وجود ندارد.
- اصلاح پیشنهادی: CSP با nonce برای اسکریپت‌ها (از طریق middleware یا هدر
  پویا) اضافه شود؛ حداقل شروع با `default-src 'self'` و
  `script-src 'self' 'nonce-…'`، ابتدا در حالت Report-Only.

### SEC-003 — نبود محافظت در برابر Clickjacking روی اپ وب

- مکان: `apps/web/next.config.ts:9-25`
- شواهد: نه `X-Frame-Options` و نه `frame-ancestors` در CSP ست نمی‌شود.
- اثر: صفحات داشبورد و پنل مدیریت قابل embed شدن در iframe هستند و مهاجم
  می‌تواند با UI redress کاربر (به‌ویژه ادمین) را فریب دهد.
- اصلاح پیشنهادی: `X-Frame-Options: DENY` (یا `frame-ancestors 'none'` در CSP)
  برای همهٔ مسیرها، به‌جز مسیرهایی که واقعاً نیاز به embed دارند.

### SEC-004 — اعتبارسنجی نشدن scheme لینک‌های کسب‌وکار در سرور

- مکان: `apps/api/src/businesses/dto/business-input.dto.ts:33` و `:76`
- شواهد: فیلدهای `url` و `website` فقط `@IsString()` و `@MaxLength` دارند.
  در سمت وب، `apps/web/src/lib/link-types.tsx:41-47` هر schemeای را بدون
  بررسی عبور می‌دهد (`/^[a-z][a-z0-9+.-]*:/i`).
- اثر: مالک کسب‌وکار می‌تواند `javascript:`، `data:` یا schemeهای ناشناخته را
  ذخیره کند. در React 19 مقدار `javascript:` در `href` خنثی می‌شود، بنابراین
  امروز XSS مستقیم نیست؛ اما این یک ریسک نهفته است (رندر در ایمیل، نسخه‌های
  آینده، یا خروجی غیرReact).
- اصلاح پیشنهادی: در DTO با `@IsUrl({ protocols: ['http','https'], require_protocol: true })`
  یا validator سفارشی، فقط `http`/`https` (و برای typeهای email/phone،
  `mailto:`/`tel:`) مجاز شود؛ در `linkHref` هم allowlist scheme اعمال شود.

---

## Low / Info

### SEC-005 — نبود گیت نقش در رابط پنل مدیریت

- مکان: `apps/web/src/components/admin-shell.tsx:85`
- شواهد: `AdminShell` هیچ بررسی نقش یا redirect ندارد؛ هر کاربر واردشده
  می‌تواند UI پنل را باز کند. API با `RolesGuard` و `@Roles('ADMIN')`
  محافظت می‌شود (`apps/api/src/admin/*.controller.ts`).
- اثر: افشای داده رخ نمی‌دهد، اما ساختار منو و صفحات مدیریت برای کاربر عادی
  قابل مشاهده است.
- اصلاح: در `AdminShell` کاربر غیر ADMIN به `/dashboard` هدایت شود.

### SEC-006 — پیش‌فرض ناامن `COOKIE_SECURE`

- مکان: `apps/api/src/config/env.schema.ts:38`
- شواهد: پیش‌فرض `'false'` است. در `.env.production` فعلی سرور مقدار `true`
  ست شده، اما اگر این متغیر جا بیفتد، کوکی refresh بدون Secure صادر می‌شود.
- اصلاح: در production اگر `COOKIE_SECURE !== 'true'` باشد، startup fail شود
  (یا پیش‌فرض بر اساس `NODE_ENV`).

### SEC-007 — بازگشت خودکار OTP pepper به JWT_SECRET

- مکان: `apps/api/src/auth/otp.service.ts:32-40`
- شواهد: در نبود `OTP_PEPPER` از `JWT_SECRET` استفاده می‌شود و فقط warning
  ثبت می‌شود. در سرور فعلی `OTP_PEPPER` ست است.
- اثر: در صورت جا افتادن متغیر، جداسازی کلیدها از بین می‌رود.
- اصلاح: `OTP_PEPPER` در production اجباری شود (zod `superRefine`).

### SEC-008 — دسترسی anonymous کل bucket در MinIO

- مکان: `docker-compose.prod.yml:59`
- شواهد: `mc anonymous set download local/$S3_BUCKET` برای کل bucket.
- اثر: برای تصاویر عمومی کسب‌وکارها مطلوب است، اما هر شیء غیرعمومی که در
  آینده در همین bucket قرار گیرد، عمومی خواهد بود.
- اصلاح: سیاست عمومی فقط برای پیشوند `businesses/` یا bucket جداگانه برای
  رسانهٔ عمومی.

### SEC-009 — غیرفعال شدن CSP با فعال کردن Swagger

- مکان: `apps/api/src/main.ts:30`
- شواهد: `contentSecurityPolicy: swaggerEnabled ? false : undefined`.
- اثر: در production پیش‌فرض Swagger خاموش است؛ اما اگر کسی
  `SWAGGER_ENABLED=true` کند، CSP هم خاموش می‌شود.
- اصلاح: CSP مخصوص Swagger با nonce، یا محدود کردن Swagger به شبکهٔ داخلی.

### SEC-010 — تگ تصویر شناور `minio/minio:latest`

- مکان: `docker-compose.prod.yml:32`
- اثر: هر بار pull ممکن است نسخهٔ بررسی‌نشده نصب شود (ریسک زنجیرهٔ تأمین).
- اصلاح: پین کردن نسخهٔ مشخص (مثلاً `minio/minio:RELEASE.2026-…`).

### SEC-011 — انتشار پورت Nginx روی همهٔ اینترفیس‌ها

- مکان: `docker-compose.prod.yml:105`
- شواهد: `'8080:80'` یعنی origin روی `0.0.0.0:8080` و بدون TLS مستقیماً
  در دسترس است و می‌تواند CDN/WAF آروان را دور بزند.
- اصلاح: bind به loopback (`127.0.0.1:8080:80`) یا فایروال فقط برای
  رنج‌های IP آروان‌کلود.

### SEC-012 — نگهداری نامحدود IP و User-Agent در لاگ ممیزی

- مکان: `apps/api/src/audit/audit.middleware.ts:30-40` و
  `apps/api/src/audit/audit.service.ts:70-90`
- اثر: داده‌های شخصی (IP/UA) بدون سیاست نگهداشت پاک‌سازی می‌شوند؛ ریسک
  حریم خصوصی، نه نفوذ.
- اصلاح: سیاست نگهداشت/پاک‌سازی دوره‌ای یا هش کردن IP.

### SEC-013 — بازتاب URL و `details` در پاسخ خطا

- مکان: `apps/api/src/common/filters/all-exceptions.filter.ts:95-102`
- شواهد: `path: request.originalUrl` و فیلدهای اضافی payload به‌عنوان
  `details` برگردانده می‌شوند.
- اثر: فعلاً نشت جدی نیست (JSON و پیام‌های کنترل‌شده)، اما اگر سرویسی
  دادهٔ داخلی در payload خطا بگذارد، به کلاینت نشت می‌کند.
- اصلاح: allowlist کردن فیلدهای `details` یا حذف آن در production.

---

## کنترل‌هایی که درست پیاده‌سازی شده‌اند

- احراز هویت: OTP با HMAC-SHA256 و pepper، محدودیت تلاش و انقضا
  (`apps/api/src/auth/otp.service.ts:188-215`)، نرخ‌محدودسازی per-IP و per-account.
- نشست: refresh token تصادفی و هش‌شده، چرخش اتمی و تشخیص استفادهٔ مجدد
  (`apps/api/src/auth/token.service.ts:58-100`)، کوکی `HttpOnly` +
  `SameSite=Lax` + `Secure` شرطی (`apps/api/src/auth/auth.controller.ts:108-118`).
- API: Helmet، `trust proxy` صریح، ValidationPipe با `whitelist` و
  `forbidNonWhitelisted`، CORS با allowlist و credentials
  (`apps/api/src/main.ts:24-66`).
- مجوزدهی: `RolesGuard` سراسری و `@Roles('ADMIN')` روی همهٔ کنترلرهای ادمین.
- مالکیت منابع: بررسی `userId` در پرداخت‌ها، فاکتورها، تیکت‌ها، کیف پول،
  استعلام‌ها و چت (`findFirst({ where: { id, userId } })`).
- آپلود: presigned PUT محدود به پیشوند کسب‌وکار، بررسی حجم و MIME در تأیید
  (`apps/api/src/businesses/media.service.ts:63-82`).
- پرداخت: تأیید سمت‌سرور با PayPing و مقایسهٔ مبلغ و `clientRefId`
  (`apps/api/src/payments/payments.service.ts:345-372`)؛ حالت fake در
  production غیرفعال است.
- بکاپ: اعتبارسنجی regex نام آرشیو و جلوگیری از path traversal
  (`apps/api/src/backup/backup.service.ts:188-196`)، تأیید `RESTORE`.
- وب: توکن دسترسی فقط در حافظه (نه localStorage)، refresh در کوکی HttpOnly،
  escape پیش‌فرض React، و JSON-LD با escape `<`.

## مواردی که باید در لبه (Edge) تأیید شوند

- TLS و WAF توسط آروان‌کلود terminate می‌شوند؛ در کد اپ دیده نمی‌شوند.
- مطمئن شوید origin روی 8080 فقط از رنج‌های آروان‌کلود قابل دسترسی است
  (SEC-011).

## ترتیب پیشنهادی اصلاح

1. SEC-001 (ارتقاء nodemailer) — نیازمند تأیید شما به‌دلیل major bump.
2. SEC-002 و SEC-003 (CSP و ضد-Clickjacking) — کم‌ریسک و سریع.
3. SEC-004 (اعتبارسنجی scheme لینک‌ها).
4. موارد Low به‌صورت تدریجی.

هر اصلاح جداگانه، با تست و کامیت مستقل انجام می‌شود.
