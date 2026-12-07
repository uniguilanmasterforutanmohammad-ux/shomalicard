# Shomalicard

Business directory and advertising platform. Every user can create any number of
businesses, and each business gets three public surfaces:

- **Business card** — logo, contact details, social links.
- **Biolink** — a lightweight mobile-first link page.
- **Profile page** — visitor reviews, 1–5 star ratings, and a photo gallery.

Public directories list business cards and biolinks with search by city and
category. Plans are monthly, quarterly, semi-annual, yearly, or pay-as-you-go
(PAYG), and admins define feature/usage limits per plan.

## Stack

NestJS 12 · Next.js 16 (App Router) · Prisma 6 · PostgreSQL 17 · Redis 7 ·
MinIO (S3) · Nginx · Docker Compose · Swagger/OpenAPI · Tailwind CSS 4.

## Versioning

The platform follows semantic versioning and shows the current version in the
site footer (`apps/web/src/lib/version.ts`). Bump it with every change: patch
for fixes, minor for new features, major for breaking changes. Keep the version
in sync across the root, `apps/api` and `apps/web` `package.json` files, then
commit the bump together with the change.

## Repository layout

```
apps/api          NestJS API (auth, directory, Prisma schema)
apps/web          Next.js frontend (auth, dashboard, directories)
infra/nginx       Reverse proxy configuration
docs              Architecture and design notes
```

راهنمای طراحی رابط کاربری: [`docs/design-system.md`](docs/design-system.md)
و قواعد الزامی وب در [`apps/web/AGENTS.md`](apps/web/AGENTS.md).

## Prerequisites

- Node.js >= 22 and pnpm 12 (`corepack enable`)
- Docker with Compose v2

## Quick start

```bash
cp .env.example .env          # skip if .env already exists
openssl rand -hex 32          # put the value in JWT_SECRET
pnpm install
pnpm infra:up                 # Postgres, Redis, MinIO
pnpm db:migrate               # create/apply Prisma migrations
pnpm db:seed                  # optional: seed cities and categories
pnpm dev:api                  # http://localhost:3001  (Swagger: /docs)
WEB_PORT=3000 pnpm dev:web    # http://localhost:3000
```

The API reads `.env` from the repo root. The web app reads `apps/web/.env.local`
for server-side rendering; copy `apps/web/.env.example` when needed. In local
development Next.js proxies `/api/v1/*` to `API_INTERNAL_URL`, so the browser
always talks to the same origin.

> This checkout's `.env` uses alternate host ports because the defaults were
> already occupied: API `4101`, web `4100`, Postgres `5434`, Redis `6381`,
> MinIO `9004/9005`, Nginx `8080`. Compose host ports are configurable through
> `POSTGRES_PORT`, `REDIS_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT`, and
> `NGINX_PORT`.

### Demo businesses (local only)

The repository ships 20 complete demo businesses with cards, biolinks, profiles,
reviews and generated artwork:

```bash
python3 scripts/demo-images.py /tmp/demo-images
SEED_RESET=1 node --env-file=.env scripts/seed-demo.mjs
```

`SEED_RESET=1` replaces existing businesses and demo owners. Omit it to seed
only into an empty database. Run `pnpm db:seed` first so cities, categories and
plans exist.

## Full stack with Docker

```bash
pnpm db:deploy                                  # against the running database
docker compose --profile app up -d --build      # api + web + nginx
```

Open `http://localhost:${NGINX_PORT}` (default `80`). Nginx serves the web app
and proxies `/api/*` and `/docs` to the API.

The API container uses `DNS_PRIMARY`/`DNS_SECONDARY` (default `1.1.1.1`,
`8.8.8.8`) for outbound DNS. Override them in `.env` if your network requires
different resolvers; otherwise outbound SMTP/email delivery can fail with
`EAI_AGAIN`.

## Authentication

Passwordless OTP over SMS or email. The same flow registers new users and logs
existing ones in.

| Method | Path                       | Purpose                                 |
| ------ | -------------------------- | --------------------------------------- |
| `POST` | `/api/v1/auth/otp/request` | Send a 6-digit code to a phone or email |
| `POST` | `/api/v1/auth/otp/verify`  | Verify the code, create the session     |
| `POST` | `/api/v1/auth/refresh`     | Rotate the refresh token                |
| `POST` | `/api/v1/auth/logout`      | Revoke the refresh session              |
| `GET`  | `/api/v1/users/me`         | Current user (Bearer token)             |

Access tokens are short-lived JWTs (15 min by default). Refresh tokens are
opaque, hashed at rest, rotated on every use, and delivered as an `httpOnly`
cookie scoped to `/api/v1/auth`. Reuse of a rotated token revokes the whole
session family.

OTP protections: 5-minute TTL, 5 attempts, 60-second resend cooldown, per-phone
and per-IP hourly limits backed by Redis.

## Businesses

Authenticated users can create any number of businesses. Each business gets a
digital business card, a biolink, and a profile page; publishing makes it
visible in the public directories and at `/b/:slug`.

| Method   | Path                               | Purpose                                |
| -------- | ---------------------------------- | -------------------------------------- |
| `GET`    | `/api/v1/businesses/mine`          | List owned businesses                  |
| `POST`   | `/api/v1/businesses`               | Create a business and its surfaces     |
| `GET`    | `/api/v1/businesses/:id`           | Read an owned business                 |
| `PATCH`  | `/api/v1/businesses/:id`           | Update business and surface details    |
| `POST`   | `/api/v1/businesses/:id/publish`   | Publish to the directories             |
| `POST`   | `/api/v1/businesses/:id/unpublish` | Move back to draft                     |
| `DELETE` | `/api/v1/businesses/:id`           | Delete an owned business               |
| `GET`    | `/api/v1/public/businesses/:slug`  | Public profile of a published business |

Manage businesses from `/dashboard`; the public page is `/b/:slug`.

### Media

Business images are uploaded to MinIO/S3 through presigned URLs. Supported
formats are JPEG, PNG, WebP, and AVIF up to 5 MB. A business can have one logo,
one avatar, one cover, and up to 20 gallery images.

| Method   | Path                                    | Purpose                    |
| -------- | --------------------------------------- | -------------------------- |
| `POST`   | `/api/v1/businesses/:id/media/presign`  | Get a presigned upload URL |
| `POST`   | `/api/v1/businesses/:id/media`          | Confirm and register media |
| `DELETE` | `/api/v1/businesses/:id/media/:mediaId` | Delete media               |

### Reviews and moderation

Authenticated visitors can submit one review per business. New reviews start as
`PENDING`; only `PUBLISHED` reviews appear on the public page and count toward
the rating. Admins moderate reviews at `/admin/reviews`.

| Method  | Path                                      | Purpose                     |
| ------- | ----------------------------------------- | --------------------------- |
| `POST`  | `/api/v1/public/businesses/:slug/reviews` | Submit a review             |
| `GET`   | `/api/v1/admin/reviews?status=PENDING`    | List reviews for moderation |
| `PATCH` | `/api/v1/admin/reviews/:id`               | Publish or reject a review  |

To create an admin, set `ADMIN_PHONE` in `.env` and run `pnpm db:seed`, or update
the user's `role` to `ADMIN` in Prisma Studio.

### Live chat and support tickets

The platform has **two separate support systems**:

- **Live chat** — real-time conversation between a user and support, streamed
  over Server-Sent Events (SSE). Each user has one persisted conversation.
  Users open it from the floating widget or `/chat`; admins answer from
  `/admin/chat`.
- **Tickets** — formal, tracked issues with subject, category, priority, status,
  assignee, and internal notes. Users open them from the widget or `/support`;
  admins triage them at `/admin/tickets`.

| Method | Path                                            | Purpose                               |
| ------ | ----------------------------------------------- | ------------------------------------- |
| `GET`  | `/api/v1/chat/conversation`                     | Get or create my live chat            |
| `POST` | `/api/v1/chat/messages`                         | Send a live chat message              |
| `POST` | `/api/v1/chat/read`                             | Mark my chat as read                  |
| `POST` | `/api/v1/chat/typing`                           | Broadcast typing                      |
| `GET`  | `/api/v1/chat/status`                           | Support availability + unread count   |
| `GET`  | `/api/v1/chat/stream`                           | SSE stream for my conversation        |
| `GET`  | `/api/v1/admin/chat/conversations`              | List conversations with unread counts |
| `GET`  | `/api/v1/admin/chat/conversations/:id`          | Conversation with messages            |
| `POST` | `/api/v1/admin/chat/conversations/:id/messages` | Reply to a user                       |
| `POST` | `/api/v1/admin/chat/conversations/:id/read`     | Mark conversation read by support     |
| `POST` | `/api/v1/admin/chat/conversations/:id/typing`   | Broadcast support typing              |
| `GET`  | `/api/v1/admin/chat/stream`                     | SSE stream for all conversations      |

Live chat includes online presence (support is online while at least one admin
has the console open), typing indicators, read receipts, unread counters, and
offline notifications/email. Nginx proxies the SSE routes without buffering.

Users open tickets from the floating support widget or `/support`. Each ticket
keeps a conversation thread (`OPEN`, `PENDING`, `RESOLVED`, `CLOSED`) with
category and priority. Admins triage tickets at `/admin/tickets`, reply to the
customer, add internal notes, and change status/priority/assignee.

| Method   | Path                                   | Purpose                                |
| -------- | -------------------------------------- | -------------------------------------- |
| `GET`    | `/api/v1/support/tickets`              | List my tickets and status counts      |
| `POST`   | `/api/v1/support/tickets`              | Create a ticket with the first message |
| `GET`    | `/api/v1/support/tickets/:id`          | Read my ticket conversation            |
| `POST`   | `/api/v1/support/tickets/:id/messages` | Reply to my ticket (reopens if closed) |
| `POST`   | `/api/v1/support/tickets/:id/close`    | Close my ticket                        |
| `GET`    | `/api/v1/admin/tickets`                | List tickets with filters and counts   |
| `GET`    | `/api/v1/admin/tickets/:id`            | Read full thread incl. internal notes  |
| `POST`   | `/api/v1/admin/tickets/:id/messages`   | Reply or add an internal note          |
| `PATCH`  | `/api/v1/admin/tickets/:id`            | Update status, priority or assignee    |
| `GET`    | `/api/v1/notifications`                | List my notifications + unread count   |
| `POST`   | `/api/v1/notifications/:id/read`       | Mark one notification as read          |
| `POST`   | `/api/v1/notifications/read-all`       | Mark all notifications as read         |
| `DELETE` | `/api/v1/notifications/:id`            | Delete a notification                  |

In-app notifications cover every important event: ticket creation/replies/status
changes, offline live-chat messages, review submission and moderation (author
and business owner), business submission and admin approval/rejection/suspension,
successful and failed payments, invoice backfill, subscription assignment or
cancellation, account activation/deactivation and role changes, boost
activation, plus a welcome notification for new accounts. Admins also receive
alerts for new tickets, new businesses awaiting review, new reviews and
successful payments. Payment notifications are best-effort and never block
fulfillment. The header bell polls every 30 seconds. When support replies
publicly (ticket or live chat) and the user has an email address, a notification
email is sent through the configured SMTP provider (best-effort; failures are
logged and do not block the reply).

### Admin

Admins use `/admin` for support tickets, review moderation, directory taxonomy,
and plan entitlements.

| Method   | Path                                        | Purpose                        |
| -------- | ------------------------------------------- | ------------------------------ |
| `GET`    | `/api/v1/admin/cities`                      | List all cities                |
| `POST`   | `/api/v1/admin/cities`                      | Create a city                  |
| `PATCH`  | `/api/v1/admin/cities/:id`                  | Update a city                  |
| `DELETE` | `/api/v1/admin/cities/:id`                  | Delete a city                  |
| `GET`    | `/api/v1/admin/categories`                  | List all categories            |
| `POST`   | `/api/v1/admin/categories`                  | Create a category              |
| `PATCH`  | `/api/v1/admin/categories/:id`              | Update a category              |
| `DELETE` | `/api/v1/admin/categories/:id`              | Delete a category              |
| `GET`    | `/api/v1/admin/plans`                       | List plans with entitlements   |
| `POST`   | `/api/v1/admin/plans`                       | Create a plan                  |
| `PATCH`  | `/api/v1/admin/plans/:id`                   | Update a plan and entitlements |
| `DELETE` | `/api/v1/admin/plans/:id`                   | Delete an unused plan          |
| `GET`    | `/api/v1/admin/businesses`                  | List businesses and plans      |
| `POST`   | `/api/v1/admin/businesses/:id/subscription` | Assign/replace a plan          |
| `DELETE` | `/api/v1/admin/businesses/:id/subscription` | Cancel at period end           |
| `GET`    | `/api/v1/admin/settings`                    | List platform settings         |
| `PUT`    | `/api/v1/admin/settings/:key`               | Update a platform setting      |

Plan features gate capabilities (`REVIEWS`, `PHOTO_UPLOAD`, …) and plan limits
cap usage, where an empty limit means unlimited. Plans with subscriptions cannot
be deleted. Assign plans from `/admin/subscriptions`; `REVIEWS` and
`PHOTO_UPLOAD`/`LOGO_UPLOAD` are enforced by the API, and gallery uploads use the
plan's `PHOTO_UPLOAD` limit. Businesses without an active subscription use the
`defaultPlanId` setting when configured, otherwise the unrestricted baseline.
Each plan also stores `allowedLinkTypes` (an allow-list of social link types such
as `website`, `telegram`, or `whatsapp`); an empty list means all types are
allowed. The business editor shows a logo picker and the API rejects disallowed
types with `LINK_TYPE_DISABLED`.
Subscription prices are set from the «قیمت‌ها» tab of `/admin/plans`: enter the
monthly base price and the quarterly/semi-annual/yearly discount percentages
plus the pay-per-use markup, and the API derives `priceToman` for each plan's
interval.

## Payments and PayPing products

Paid plan upgrades, renewals, and boosts go through the PayPing gateway. Set
`PAYPING_TOKEN` (and optionally `PAYPING_BASE_URL`, default
`https://api.payping.ir`) in the root `.env`. The callback defaults to
`${WEB_ORIGIN}/api/v1/payments/payping/callback`; override it with
`PAYPING_CALLBACK_URL` when the API is reachable on another origin.

| Method  | Path                                   | Purpose                              |
| ------- | -------------------------------------- | ------------------------------------ |
| `POST`  | `/api/v1/payments/checkout/upgrade`    | Create a payment for a plan upgrade  |
| `POST`  | `/api/v1/payments/checkout/renew`      | Create a payment for a renewal       |
| `POST`  | `/api/v1/payments/checkout/boost`      | Create a payment for a boost         |
| `GET`   | `/api/v1/payments/:id`                 | Poll the status of a payment         |
| `POST`  | `/api/v1/payments/fake/:id/confirm`    | Confirm a fake local payment         |
| `POST`  | `/api/v1/payments/fake/:id/cancel`     | Cancel a fake local payment          |
| `POST`  | `/api/v1/payments/payping/callback`    | PayPing return URL (form-urlencoded) |
| `GET`   | `/api/v1/admin/payping/status`         | Catalog/product sync status          |
| `POST`  | `/api/v1/admin/payping/sync`           | Create/update every PayPing product  |
| `POST`  | `/api/v1/admin/payping/sync/boosts`    | Create/update the boost products     |
| `POST`  | `/api/v1/admin/payping/sync/:planId`   | Create/update one plan's intervals   |
| `GET`   | `/api/v1/invoices`                     | List the current user invoices       |
| `GET`   | `/api/v1/invoices/:id`                 | One invoice of the current user      |
| `GET`   | `/api/v1/admin/invoices`               | List every invoice with filters      |
| `POST`  | `/api/v1/admin/invoices/backfill`      | Invoice paid payments missing one    |
| `GET`   | `/api/v1/admin/users`                  | List accounts with search/filters    |
| `GET`   | `/api/v1/admin/users/:id`              | Full account profile and activity    |
| `PATCH` | `/api/v1/admin/users/:id`              | Activate/deactivate or change role   |
| `GET`   | `/api/v1/admin/businesses`             | Moderation queue with status filter  |
| `GET`   | `/api/v1/admin/businesses/:id`         | Business with card/biolink surfaces  |
| `POST`  | `/api/v1/admin/businesses/:id/approve` | Approve and publish the business     |
| `POST`  | `/api/v1/admin/businesses/:id/reject`  | Reject with a note for the owner     |
| `POST`  | `/api/v1/admin/businesses/:id/suspend` | Suspend a published business         |

### Fake gateway (local development)

`PAYMENT_PROVIDER` selects the gateway. It defaults to `fake` outside
production and to `payping` in production, so local checkouts never call
PayPing and never move money. In fake mode a paid checkout returns
`gatewayUrl = ${WEB_ORIGIN}/pay/fake/<paymentId>`; that page shows the amount
with «پرداخت موفق» and «انصراف از پرداخت» buttons, and confirming it runs the
same fulfillment transaction (plan/boost activation + invoice) as a real
callback. The fake endpoints return `PAYMENT_NOT_FOUND` when
`PAYMENT_PROVIDER=payping`, so they are inert in production.

Free (zero-price) checkouts are applied immediately without contacting PayPing.
Paid checkouts return `{ applied: false, paymentId, gatewayUrl }`; the browser
is redirected to `gatewayUrl`. After the gateway returns, the API verifies the
amount and `clientRefId` with PayPing and then fulfills the order in a single
transaction. The PayPing catalog mirrors the sellable items: every paid plan is
synced once per interval (یک‌ماهه، سه‌ماهه، شش‌ماهه، یک‌ساله) plus the boost
products (نردبانی و صدر جایگاه روزانه). The
«همگام‌سازی با پی‌پینگ» button on `/admin/plans` (or `/admin/payping`) creates
missing products and updates existing ones after a price or name change.

Every successful payment also issues a numbered invoice (`SC-000001`) inside
the same fulfillment transaction. Customers see them at `/dashboard/invoices`
and admins at `/admin/invoices`; both pages render a printable invoice and the
admin page can backfill invoices for payments completed before invoicing
existed.

Admins manage accounts at `/admin/users`: the list supports search, role and
active filters, and each profile shows the account's businesses, subscriptions,
payments, invoices, tickets, reviews, chat, usage counters, login sessions and
notifications. Deactivating an account revokes its active sessions; the last
active admin cannot be demoted and admins cannot restrict their own account.

### Business publishing review

Owners no longer publish directly. `POST /businesses/:id/publish` moves a draft
to `PENDING_REVIEW` (and `POST /businesses/:id/unpublish` cancels the request).
Public pages and directory listings only serve `PUBLISHED` businesses, so a
pending or rejected business stays hidden. Admins review the business together
with its business card and biolink at `/admin/businesses`, then approve
(`PUBLISHED`), reject with a required note (`REJECTED`) or suspend a live
business (`SUSPENDED`). The review note is shown to the owner on the dashboard
and business edit page, and suspended businesses cannot be resubmitted by the
owner.

## SMS and email providers

- **Melipayamak** (console OTP service): set `MELIPAYAMAK_OTP_TOKEN`. The
  provider generates the code and returns it in the response, so the API stores
  and verifies the delivered code itself.
- **Melipayamak** (legacy shared/pattern API): set `MELIPAYAMAK_SHARED_TOKEN`
  and `MELIPAYAMAK_OTP_BODY_ID`. Used only when `MELIPAYAMAK_OTP_TOKEN` is empty;
  the locally generated code is sent as `args: [code]`.
- **Chabokan cloud email** (SMTP): set `CHABOKAN_SMTP_HOST`, `CHABOKAN_SMTP_PORT`,
  `CHABOKAN_SMTP_USER`, `CHABOKAN_SMTP_PASS`. Existing `MAIL_HOST`, `MAIL_PORT`,
  `MAIL_SECURE`, `MAIL_USER`, and `MAIL_PASSWORD` variables are also supported.

If a provider is not configured, development logs the OTP to the API console;
production fails closed with a `5xx` instead of silently skipping delivery.

## Commands

| Command                              | Description                        |
| ------------------------------------ | ---------------------------------- |
| `pnpm dev`                           | Run API and web in parallel        |
| `pnpm dev:api` / `pnpm dev:web`      | Run one app                        |
| `pnpm build`                         | Build all apps                     |
| `pnpm lint` / `pnpm format`          | ESLint / Prettier                  |
| `pnpm typecheck`                     | TypeScript checks for all apps     |
| `pnpm test`                          | Vitest unit tests                  |
| `pnpm db:generate`                   | Regenerate Prisma Client           |
| `pnpm db:migrate` / `pnpm db:deploy` | Dev migration / production deploy  |
| `pnpm db:seed`                       | Seed cities and categories         |
| `pnpm db:studio`                     | Prisma Studio                      |
| `pnpm erd`                           | Generate ER diagrams in `docs/erd` |
| `pnpm erd:ui`                        | Run ChartDB locally on port 8090   |
| `pnpm infra:up` / `pnpm infra:down`  | Start/stop local datastores        |

## SEO, AI and crawlers

The web app ships crawl and answer-engine friendly routes out of the box:

| Route                   | Purpose                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/robots.txt`           | Allows public pages and explicitly allows AI crawlers (GPTBot, ClaudeBot, PerplexityBot, …); blocks `/api/`, `/dashboard`, `/admin`, `/auth`, `/chat`, `/support`. |
| `/sitemap.xml`          | Static pages plus every `PUBLISHED` business, generated from `GET /api/v1/public/businesses/sitemap`.                                                              |
| `/llms.txt`             | Markdown index for LLM assistants, including citation rules.                                                                                                       |
| `/feed.xml`             | RSS 2.0 feed of the latest published businesses.                                                                                                                   |
| `/manifest.webmanifest` | PWA metadata (Persian, RTL).                                                                                                                                       |
| `/og-image.png`         | Branded 1200×630 Open Graph image.                                                                                                                                 |

- Structured data (JSON-LD): `Organization`, `WebSite` + `SearchAction`, `FAQPage` on the home page; `LocalBusiness` with `PostalAddress`, `AggregateRating` and `Review`, plus `BreadcrumbList` on business pages; `ItemList` on directory pages.
- Filtered, sorted or paginated directory URLs are `noindex` with a canonical pointing at the clean path; private areas also send `X-Robots-Tag: noindex, nofollow`.
- `NEXT_PUBLIC_SITE_URL` is the canonical origin baked into metadata, sitemap, robots and llms.txt. It is inlined at build time, so pass it as a Docker build arg (`docker compose build web`) and set the real HTTPS origin in production.
- nginx compresses text responses and caches `/_next/static/*` immutably.

## Security notes

- Never commit `.env`; only `.env.example` is tracked.
- Restrict `/docs` (Swagger) behind network policy or auth in production.
- MinIO is configured with anonymous read in local Compose only; use presigned
  URLs or a CDN in production.
- All request bodies are validated with `whitelist` + `forbidNonWhitelisted`.
- Responses include an `x-request-id`; unhandled errors are logged server-side.

See `docs/architecture.md` for the data model, subscription design, and scaling
notes.
