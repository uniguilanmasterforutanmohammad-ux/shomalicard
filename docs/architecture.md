# Architecture

## Goals

Mobile-first business discovery with a secure, stateless API that can scale
horizontally. Each business is independently owned, publishable, and monetizable
through plans with admin-defined feature and usage limits.

## Runtime topology

```
Browser ──► Nginx ──► Next.js (SSR/UI)
                 └──► NestJS API ──► PostgreSQL
                                  ├─► Redis (rate limits, short-lived state)
                                  └─► MinIO / S3 (media)
```

The API is stateless (JWT + DB-backed refresh sessions), so multiple replicas can
run behind Nginx or a cloud load balancer.

## API modules

| Module             | Responsibility                                               |
| ------------------ | ------------------------------------------------------------ |
| `auth`             | OTP request/verify, JWT issuance, refresh rotation, logout   |
| `users`            | Authenticated profile (`/users/me`)                          |
| `businesses`       | Owned business CRUD, surfaces, publishing, public profile    |
| `reviews`          | Review submission, admin moderation, public ratings          |
| `support`          | Customer tickets, threaded replies, internal admin notes     |
| `chat`             | Real-time live chat: conversations, SSE stream, presence     |
| `admin`            | City/category taxonomy and plan entitlement management       |
| `entitlements`     | Active subscription resolution and feature/limit checks      |
| `directory`        | Public business-card and biolink listings, filters           |
| `notifications`    | In-app notifications, SMS and email (Chabokan SMTP) adapters |
| `prisma` / `redis` | Global infrastructure clients                                |
| `health`           | Liveness/readiness for DB and Redis                          |

Cross-cutting: global JWT guard with `@Public()`, exception filter, validation
pipe, Helmet, CORS allow-list, request IDs, Swagger.

## Data model

- `User` — unique nullable `phone` and `email`; OTP verification timestamps.
- `OtpCode` — audit trail of challenges: channel, identifier, HMAC code hash,
  attempts, expiry, consumption time.
- `RefreshSession` — hashed refresh token, device/IP metadata, revocation time.
- `Business` — owned by a user, optionally linked to `City` and `Category`;
  lifecycle `DRAFT → PUBLISHED` (or `SUSPENDED`).
- `BusinessCard`, `BioLink`, `BusinessProfile` — one-to-one surfaces per business.
- `Media` — S3 object metadata (`LOGO`, `COVER`, `GALLERY`, `AVATAR`).
- `Review` — rating 1–5, moderation status, optional author.
- `Plan`, `PlanFeature`, `PlanLimit` — admin-managed entitlements. A `null`
  limit means unlimited; `PAYG` uses `UsageRecord` metering.
- `Subscription` — period-based entitlement attached to a business.
- `AdminSetting` — key/value configuration for platform-wide switches.
- `Ticket` / `TicketMessage` — support conversation owned by a user, with
  category, priority, status, assignee, and internal-only admin notes.
- `ChatConversation` / `ChatMessage` — one live chat thread per user with read
  timestamps and persisted message history (separate from tickets).
- `Notification` — per-user in-app notification with type, title, optional body,
  deep link, and read timestamp.

Indexes cover directory queries (`status`, `cityId`, `categoryId`), ownership,
OTP lookup, and session expiry.

## Financial and inquiry retention

- `Payment`, `Invoice`, `Wallet`, `WalletTransaction`, `Subscription`,
  `AssetInquiry`, `VerificationRequest`, `InquiryResult`, `UserPhone` and
  `UserBankCard` reference `User` with `ON DELETE RESTRICT`. A hard delete of an
  account with history fails instead of cascading the records away; deactivate
  the account (`isActive = false`) instead.
- Admin lookup: `GET /admin/users?search=<phone|email>` resolves the account,
  and `GET /admin/users/:id` returns every payment, invoice, wallet transaction,
  subscription, asset inquiry, verification request and inquiry result.
- `GET /admin/inquiries/results?search=<phone|email>` filters the inquiry log
  server-side; invoices are searchable by buyer phone/email as well.

## OTP authentication flow

1. Client posts an identifier (phone or email) to `auth/otp/request`.
2. The API normalizes it (`+989…` / lowercase email) and applies Redis limits:
   per-IP hourly, per-identifier hourly, and a resend cooldown.
3. A fallback code is generated with `crypto.randomInt`; the SMS adapter may
   instead let Melipayamak's OTP service generate it and return the delivered
   code. Only `HMAC-SHA256(challengeId:code, pepper)` is stored in `OtpCode`.
4. The code is delivered through the SMS or email adapter. Delivery failure
   clears the cooldown and no challenge is persisted.
5. `auth/otp/verify` checks expiry, attempt count, and hash in constant time,
   consumes the challenge atomically, then upserts the user by phone/email.
6. A refresh session is created; the access JWT (`sub`, `role`, `sid`) is
   returned in JSON and the refresh token is set as an `httpOnly` cookie.

Account existence is never revealed: requesting a code returns the same shape
for new and existing users.

## Tokens and sessions

- Access token: HS256 JWT, 15 minutes, validated by `passport-jwt`; the user is
  re-checked in the database on each request so disabled accounts lose access.
- Refresh token: 48 random bytes, SHA-256 hashed in `RefreshSession`. Rotation
  revokes the old row; presenting a revoked token revokes all active sessions
  for that user (reuse detection).
- Logout revokes the session and clears the cookie.

## Plans, limits, and PAYG

Entitlements are data, not code. `PlanFeature.enabled` gates a capability
(e.g. `REVIEWS`, `PHOTO_UPLOAD`); `PlanLimit.limit` caps usage (e.g. number of
gallery photos), with `null` meaning unlimited. Unsubscribed businesses fall back
to the `defaultPlanId` setting or an unrestricted baseline. Admins assign plans
from `/admin/subscriptions`; assigning a new plan expires the previous active
subscription. Cancellation keeps access until `currentPeriodEnd`. Media uploads
check `LOGO_UPLOAD`/`PHOTO_UPLOAD`, gallery caps use the plan's `PHOTO_UPLOAD`
limit, and review submission checks `REVIEWS`. `UsageRecord` stores metered
events (`CARD_VIEW`, `SMS_OTP`, …) for PAYG billing and analytics.

`Plan.allowedLinkTypes` restricts which social link types (website, telegram,
whatsapp, instagram, …) a business may attach to its card. An empty array means
every type is allowed. The API rejects out-of-plan types with
`LINK_TYPE_DISABLED`, hides disallowed types on the public business page, and
`/dashboard/businesses/:id` only enables the matching logo buttons.

Pricing is derived from a monthly base: `Plan.monthlyPriceToman` plus
`quarterlyDiscount`, `semiAnnualDiscount`, `yearlyDiscount`, and
`payPerUseMarkup` percentages produce the price table in the admin «قیمت‌ها» tab
(`/admin/plans`). `Plan.priceToman` is recomputed as the effective price for the
plan's own interval whenever pricing fields or the interval change.

## Directory read model

Public listings filter on `status = PUBLISHED` and an active surface
(`card`/`bioLink`). Search covers business name and tagline with
case-insensitive `contains`; city and category are slug filters. Ratings are
computed from published reviews on the current page. For larger catalogs,
replace `contains` with PostgreSQL `pg_trgm` indexes or an external search
engine, and cache listings in Redis/CDN.

## Media

Uploads use presigned MinIO/S3 URLs. The API issues a short-lived `PUT` URL,
then verifies the object with `HeadObject` before creating `Media`. Object keys
are scoped to the business and media kind. MIME types are restricted to JPEG,
PNG, WebP, and AVIF with a 5 MB limit; logos, avatars, and covers replace the
previous image, while galleries are capped at 20. Public URLs come from
`S3_PUBLIC_URL` in development; production should use private buckets, a CDN,
and image re-encoding.

## Reviews

Authenticated users submit one review per business. Reviews are created as
`PENDING` and are only visible (and included in ratings) once an admin publishes
them. `BusinessProfile.reviewsEnabled` and `ratingEnabled` gate the public UI.
Admins use `/admin/reviews` or the `/admin/reviews` API to publish or reject.

## Support and notifications

Tickets are a separate system from live chat. Users create a ticket with a
subject, category, priority, and first message; replies append to
`TicketMessage` and bump `lastMessageAt`. A reply on a `RESOLVED`/`CLOSED` ticket
reopens it as `OPEN`. Admins can reply publicly (which moves the ticket to
`PENDING` and notifies the owner) or add internal notes that are never returned
to the user API. Status, priority, and assignee are admin-managed.

`NotificationsService` is the single entry point for in-app notifications and
best-effort email delivery. Ticket creation notifies the owner and all active
admins, replies notify the other party, status changes notify the owner, and
review moderation notifies the review author. The web client exposes a header
bell (30s polling, mark-read actions) and a floating support widget with two
tabs: live chat and tickets.

## Live chat

Live chat is intentionally separate from tickets. A user can have many
`ChatConversation` rows, but at most one `OPEN` at a time (enforced by a partial
unique index). Closing a conversation archives it; the next visit or message
opens a fresh one, and `GET /chat/conversations` lists the history behind the
archive UI. Realtime delivery uses Server-Sent Events (`/chat/stream` for users,
`/admin/chat/stream` for support) with an in-process event bus and connection
registry:

- support is "online" while at least one admin holds an admin stream;
- user presence is tracked per connection and broadcast to admins;
- message, typing, and read events are scoped to the conversation owner;
- offline recipients get an in-app `CHAT_MESSAGE` notification, and offline
  users with an email also receive a best-effort email.

The web client consumes the stream with `fetch` + `ReadableStream` so the bearer
token stays in the `Authorization` header (no query-string tokens). Nginx
disables buffering for the two stream routes. The event bus is in-process; for
horizontal scaling it should move to Redis pub/sub (the Redis client is already
available).

## Security checklist

- OTP hashes, attempt caps, cooldowns, and per-IP limits.
- Refresh rotation with reuse detection; `httpOnly`, `SameSite=Lax` cookies.
  Set `COOKIE_SECURE=true` when serving over HTTPS (it is not inferred from
  `NODE_ENV`, so plain-HTTP self-hosting keeps working).
- Global validation with unknown-field rejection; Helmet; explicit CORS origins.
- Generic auth errors to avoid account enumeration; request IDs for tracing.
- Secrets only in environment variables; Swagger restricted in production.
- Future: CSRF tokens for cookie-authenticated mutations, admin RBAC/CASL,
  audit log, and per-business authorization policies.

## Next steps

1. Image re-encoding/thumbnails and CDN delivery.
2. Payment integration, invoice history, and PAYG metering jobs.
3. Enforce remaining surface entitlements (`BUSINESS_CARD`, `BIOLINK`,
   `PROFILE_PAGE`) during publish and directory reads.
4. Directory caching, trigram search, and e2e tests in CI.
