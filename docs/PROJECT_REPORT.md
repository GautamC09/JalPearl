# JalPearl Technical Due-Diligence Report

**Audit date:** 2026-12-15. **Scope:** repository state after the local order workflow implementation. Claims use VERIFIED (directly visible in source/config or directly measured), INFERRED (reasoned from cited implementation), and NOT VERIFIED (requires missing evidence or a live service). Citations point to repository files and line numbers. The checkout contained pre-existing modifications when reviewed; this report does not attribute them to this audit.

## 1. Executive summary

**VERIFIED:** JalPearl is a React/TanStack Start aquarium storefront with Supabase auth/data, a browser cart, product management, and care guides ([src/routes/index.tsx:13](../src/routes/index.tsx), [src/routes/products.tsx:15](../src/routes/products.tsx), [src/contexts/AuthContext.tsx:1](../src/contexts/AuthContext.tsx), [src/routes/admin/products.tsx:59](../src/routes/admin/products.tsx)). Checkout submits an authenticated order request; SQL recalculates prices, reserves stock, and creates a pending-review order ([src/routes/checkout.tsx:66](../src/routes/checkout.tsx), [supabase/migrations/20261215000100_manual_order_workflow.sql:88](../supabase/migrations/20261215000100_manual_order_workflow.sql)). Admins can accept or decline; declines restore inventory, and both transitions enqueue customer email events ([src/routes/admin/orders.tsx:86](../src/routes/admin/orders.tsx), [supabase/migrations/20261215000100_manual_order_workflow.sql:221](../supabase/migrations/20261215000100_manual_order_workflow.sql)). Brevo sending code and an email outbox exist, but live credentials/sender and Auth SMTP configuration remain unverified ([src/lib/order-email.server.ts:1](../src/lib/order-email.server.ts), [docs/LOCAL_DEVELOPMENT.md:31](LOCAL_DEVELOPMENT.md)). The owner reports running the workflow migration in the hosted Supabase SQL Editor; owner-provided read-only checks returned the `order_email_outbox` relation and the expected workflow columns. This is owner-reported live state, not an independent connection or an end-to-end test. No order, RLS, or email delivery test has been reported. **INFERRED:** This remains an early commerce prototype, not production-ready, because runtime behavior, mail provider setup, and deployment security are unverified. Strengths include atomic server-side price/stock validation, request idempotency, role-checked order transitions, and durable email-event records ([supabase/migrations/20261215000100_manual_order_workflow.sql:162](../supabase/migrations/20261215000100_manual_order_workflow.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:138](../supabase/migrations/20261215000100_manual_order_workflow.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:29](../supabase/migrations/20261215000100_manual_order_workflow.sql)). Key remaining risks are unverified full runtime behavior, absent live email configuration, incomplete inventory history/analytics, local-only cart persistence, and no automated tests ([src/contexts/CartContext.tsx:67](../src/contexts/CartContext.tsx), [package.json:6](../package.json)).

**Five strengths:** route-based storefront; Supabase Auth; server recalculates order totals; stock reservations and decline restoration are transactional; transactional email outbox with retry UI exists. **Five key risks:** live order/RLS behavior not tested; email provider credentials and Auth SMTP are not configured; hosted migration history was changed through SQL Editor and is not reconciled with CLI history; cart is local-only; no automated test suite. Citations are given in the relevant sections below.

## 2. System overview

### Architecture

**VERIFIED:** This repository contains a browser/server-rendered web storefront with Supabase as its configured external data/auth/storage provider. No audio capture, ASR, event bus, GPU worker, PDF renderer, or independent Postgres client is present. The updated flow is Browser → Supabase RPC and tables for order creation/stock reservation, then browser admin UI → role-checked RPC for resolution ([src/routes/checkout.tsx:66](../src/routes/checkout.tsx), [src/routes/admin/orders.tsx:86](../src/routes/admin/orders.tsx), [supabase/migrations/20261215000100_manual_order_workflow.sql:88](../supabase/migrations/20261215000100_manual_order_workflow.sql)).

```mermaid
flowchart LR
  Browser[Browser: React routes, auth, cart] --> App[TanStack Start / Vite server]
  App -->|SSR and app assets| Browser
  Browser -->|Supabase JS with publishable key and user session| SB[Supabase Auth, Postgres, Storage]
  Admin[Admin product UI] -->|RLS-protected data and image operations| SB
  SB -->|products, profiles, guides, order schema| Browser
  Browser -->|authenticated server functions| App
  App -->|service-role reads and outbox updates| SB
  App -->|transactional email API| Brevo[Brevo]
```

### Runtime topology

**VERIFIED:** The application entry fetch delegates requests to TanStack Start's server entry and normalizes some 500 responses ([src/server.ts:40](../src/server.ts)). A Start instance installs client function auth attachment and server request error middleware ([src/start.ts:21](../src/start.ts)). **NOT VERIFIED:** Actual production OS, server process count, region, CPU/memory, concurrency settings, Supabase deployment tier, and runtime topology require deployment configuration and access. No explicit application queues, worker pools, or GPU paths were found.

### Repository map

**VERIFIED:** Top-level application directories are `src/` (routes, components, contexts, integration and assets), `supabase/` (SQL schema and config), `docs/` (this report), plus generated/build/dependency directories `.output/`, `.tanstack/`, `dist/`, and `node_modules/`. Top-level config/package files include `package.json`, `package-lock.json`, `bun.lock`, `bunfig.toml`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, and `components.json` (inventory command: `rtk rg --files -g '!node_modules' -g '!dist' -g '!.output' -g '!.tanstack'`). The repository includes route modules `index`, `about`, `products`, `cart`, `checkout`, `login`, `guides`, and `admin` ([src/routes/index.tsx:13](../src/routes/index.tsx), [src/routes/checkout.tsx:5](../src/routes/checkout.tsx), [src/routes/admin.tsx:6](../src/routes/admin.tsx)). **NOT VERIFIED:** Exhaustive line counts by directory were not successfully collected in this audit; the command output did not provide reliable per-file counts.

## 3. Technology inventory

Versions below are **declared manifest ranges**, not claimed installed versions. `package.json` uses ranges for nearly all dependencies; exact lock-resolved versions were not audited. No model-based AI dependencies or APIs were found.

| Layer | Exact version (verified) | Where used | Purpose | Runs on | Alternatives |
|---|---|---|---|---|---|
| ASR, diarization, VAD, sentiment, voice emotion, language ID | Not present | — | — | — | Not applicable |
| Web framework/router | Manifest ranges: `@tanstack/react-start ^1.167.50`, `@tanstack/react-router ^1.168.25`; exact installed versions NOT VERIFIED | `src/routes/*`, `src/server.ts`, `src/start.ts` | SSR and route handling | Browser and Node-compatible server | Next.js, Remix, React Router framework |
| UI | Manifest ranges: React/React DOM `^19.2.0`, Tailwind `^4.2.0`; exact resolved versions NOT VERIFIED | `src/routes/*`, `src/components/*`, `src/styles.css` | Storefront interface | Browser | Other React UI stacks |
| Data/cache | Manifest range React Query `^5.83.0` | `src/routes/admin/products.tsx:2` | Admin product query/mutations | Browser | TanStack Router loaders |
| Auth/database/storage | Manifest range `@supabase/supabase-js ^2.108.2` | `src/integrations/supabase/client.ts:2` | Auth, SQL API, object storage | Supabase cloud plus browser | First-party backend/API |
| Database/migrations | Versioned SQL files; selected workflow objects owner-confirmed in hosted PostgreSQL; full behavior NOT VERIFIED | `supabase/migrations/20261215000000_initial_schema.sql:1`, `supabase/migrations/20261215000100_manual_order_workflow.sql:1` | Initial schema and order workflow | Supabase Postgres | Local Supabase CLI integration |
| Authentication | Supabase Auth via Supabase JS | `src/routes/login.tsx:215`, `src/contexts/AuthContext.tsx:64` | Sign-in, sign-up, reset and session state | Supabase plus browser | Other managed identity provider |
| Transactional email | Brevo API implemented; credentials and sender NOT VERIFIED/configured | `src/lib/order-email.server.ts:1`, `supabase/migrations/20261215000100_manual_order_workflow.sql:31` | Admin order alert and customer accept/decline mail; Supabase Auth SMTP is configured separately | Server to Brevo cloud | Resend, MailerSend, SES; custom SMTP is provider-dependent |
| Audio storage | Not present | — | — | — | — |
| LLM summary | Not present | — | — | — | — |
| PDF/charts | PDF export not present; Recharts range `^2.15.4` declared | `src/components/ui/chart.tsx:1` | Chart UI primitive | Browser | Other chart libraries |
| Tests | No test script or test framework declared in `package.json:6` | — | No automated test command | — | Vitest/Playwright |
| Tooling | TypeScript range `^5.8.3`, Vite `^8.0.16`, ESLint `^9.32.0`, Prettier `^3.7.3`; exact installed versions NOT VERIFIED | `package.json:6` | Build, type language, lint, formatting | Development/build host | Pin exact toolchain versions |

**VERIFIED:** No pinned model checkpoint, precision, parameter count, or model license applies because no inference model is present. **NOT VERIFIED:** Third-party package licenses and exact dependency CVEs require lockfile/license and advisory database analysis; this report did not run an audit. No requirements.txt is present; `.env.example` lists names with blank secret values ([.env.example:1](../.env.example)).

## 4. Real-time pipeline in detail

**VERIFIED:** Not present. This repository is not an audio streaming/transcription application. There are no microphone capture, WebSocket event types, audio framing, partial/final transcript protocol, diarization, VAD, or streaming concurrency paths in the inspected source. The route inventory and Supabase clients show a web storefront instead ([src/routes/index.tsx:13](../src/routes/index.tsx), [src/integrations/supabase/client.ts:1](../src/integrations/supabase/client.ts)).

## 5. Backend API and data layer

### Endpoints

**VERIFIED:** Application routes are file-based page routes; no custom REST endpoint inventory was found. Checkout uses Supabase RPC directly for the order workflow. Route modules include `/`, `/about`, `/products`, `/cart`, `/checkout`, `/login`, `/guides`, `/guides/$guideId`, and `/admin` with nested admin pages ([src/routes/index.tsx:13](../src/routes/index.tsx), [src/routes/checkout.tsx:66](../src/routes/checkout.tsx), [src/routes/admin.tsx:6](../src/routes/admin.tsx)). Supabase JS calls go directly to Supabase; auth middleware exists for Start server functions ([src/integrations/supabase/auth-middleware.ts:9](../src/integrations/supabase/auth-middleware.ts)). **NOT VERIFIED:** Deployed HTTP methods, hosting rewrites, and rate limits need deployment config/provider access.

### Database schema

**VERIFIED:** The baseline SQL schema defines seven application tables; the workflow migration adds an eighth, `order_email_outbox`. Selected columns and constraints follow directly from the `CREATE TABLE` definitions; primary/unique indexes and the migration's request-id index are documented below ([supabase/schema.sql:2](../supabase/schema.sql), [supabase/schema.sql:44](../supabase/schema.sql), [supabase/schema.sql:107](../supabase/schema.sql), [supabase/schema.sql:139](../supabase/schema.sql), [supabase/schema.sql:145](../supabase/schema.sql), [supabase/schema.sql:167](../supabase/schema.sql), [supabase/schema.sql:176](../supabase/schema.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:31](../supabase/migrations/20261215000100_manual_order_workflow.sql)).

| Table | Columns and constraints (schema-defined) | Relationships / policies |
|---|---|---|
| `profiles` | `id UUID` PK/FK to `auth.users` cascade; `email TEXT NOT NULL`; `full_name TEXT`; `role TEXT DEFAULT 'user' CHECK user/admin`; `created_at TIMESTAMPTZ NOT NULL` | SELECT public; insert self; update self ([supabase/schema.sql:2](../supabase/schema.sql)) |
| `products` | `id UUID` PK/default; `name TEXT NOT NULL`; category/status enums; `price DECIMAL(10,2) NOT NULL`; `info TEXT`; `image_url TEXT`; `ecosystem_parameters JSONB`; `created_at TIMESTAMPTZ NOT NULL`; migration adds `stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK >= 0` | Public SELECT; admin writes ([supabase/schema.sql:41](../supabase/schema.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:4](../supabase/migrations/20261215000100_manual_order_workflow.sql)) |
| `care_guides` | `id UUID` PK/default; `title TEXT NOT NULL`; `slug TEXT UNIQUE NOT NULL`; `content TEXT NOT NULL`; `image_url TEXT`; `author_id UUID` FK profiles; `category TEXT`; `published_at TIMESTAMPTZ`; `created_at TIMESTAMPTZ NOT NULL` | Public SELECT; admin writes ([supabase/schema.sql:107](../supabase/schema.sql)) |
| `carts` | `id UUID` PK/default; `user_id UUID NOT NULL UNIQUE` FK profiles cascade; `created_at TIMESTAMPTZ NOT NULL` | Own user policy ([supabase/schema.sql:139](../supabase/schema.sql)) |
| `cart_items` | `id UUID` PK/default; `cart_id UUID NOT NULL` FK carts cascade; `product_id UUID NOT NULL` FK products cascade; `quantity INTEGER NOT NULL CHECK > 0`; `created_at TIMESTAMPTZ NOT NULL`; unique `(cart_id, product_id)` | RLS through parent cart ownership ([supabase/schema.sql:145](../supabase/schema.sql)) |
| `orders` | `id UUID` PK/default; `user_id UUID NOT NULL` FK profiles restrict; `total_amount DECIMAL(10,2) NOT NULL`; `status TEXT` with migration-expanded check and default `pending_review`; `shipping_address JSONB NOT NULL`; `created_at TIMESTAMPTZ NOT NULL`; migration adds nullable `customer_name`, `customer_phone`, `request_id UUID`; partial unique index on `(user_id, request_id)` when request ID is not null | User select; insertion/resolution through RPC; admin all ([supabase/schema.sql:167](../supabase/schema.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:13](../supabase/migrations/20261215000100_manual_order_workflow.sql)) |
| `order_items` | `id UUID` PK/default; `order_id UUID NOT NULL` FK orders cascade; `product_id UUID NOT NULL` FK products restrict; `quantity INTEGER NOT NULL CHECK > 0`; `price_at_time DECIMAL(10,2) NOT NULL`; `created_at TIMESTAMPTZ NOT NULL`; migration adds nullable `product_name` snapshot | Owner select through order; insertion through RPC; admin all ([supabase/schema.sql:176](../supabase/schema.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:24](../supabase/migrations/20261215000100_manual_order_workflow.sql)) |
| `order_email_outbox` | `id UUID` PK/default; `order_id UUID NOT NULL` FK orders cascade; `event_type TEXT` checked against request/accepted/declined; `status TEXT` pending/sending/sent/failed; `attempts INTEGER NOT NULL CHECK >= 0`; `last_error TEXT`; `created_at`, `updated_at` required timestamps; `sent_at TIMESTAMPTZ` | Unique `(order_id,event_type)`; RLS enabled with no client policies; service role only ([supabase/migrations/20261215000100_manual_order_workflow.sql:31](../supabase/migrations/20261215000100_manual_order_workflow.sql)) |

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : profile
  PROFILES ||--o| CARTS : owns
  CARTS ||--o{ CART_ITEMS : contains
  PRODUCTS ||--o{ CART_ITEMS : selected
  PROFILES ||--o{ ORDERS : places
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS ||--o{ ORDER_EMAIL_OUTBOX : notifies
  PRODUCTS ||--o{ ORDER_ITEMS : purchased
  PROFILES ||--o{ CARE_GUIDES : authors
```

**VERIFIED (owner-provided SQL Editor output):** The workflow migration was run in hosted Supabase SQL Editor; read-only checks returned the outbox relation and expected workflow columns ([supabase/migrations/20261215000100_manual_order_workflow.sql:5](../supabase/migrations/20261215000100_manual_order_workflow.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:34](../supabase/migrations/20261215000100_manual_order_workflow.sql)). **NOT VERIFIED:** RPC behavior, RLS behavior, backups, retention, and full hosted catalog state were not independently tested. Manual SQL execution does not reconcile CLI migration history; do not push the initial baseline to an already-populated project before reconciling history ([docs/LOCAL_DEVELOPMENT.md:3](LOCAL_DEVELOPMENT.md)).

### Persistence and storage

**VERIFIED:** The cart remains in React state and browser `localStorage`, but checkout sends only product IDs and quantities to `request_manual_order`; SQL reads current prices, reserves inventory, and creates order/item rows atomically ([src/contexts/CartContext.tsx:67](../src/contexts/CartContext.tsx), [src/routes/checkout.tsx:66](../src/routes/checkout.tsx), [supabase/migrations/20261215000100_manual_order_workflow.sql:182](../supabase/migrations/20261215000100_manual_order_workflow.sql)). Cart synchronization between devices is not implemented. Admin product image upload uses a generated object path and public bucket URL ([src/routes/admin/products.tsx:885](../src/routes/admin/products.tsx), [supabase/schema.sql:76](../supabase/schema.sql)). **NOT VERIFIED:** Runtime upload limits, retention, backups, and live database behavior.

## 6. Authentication and authorization

```mermaid
flowchart LR
  User[User] --> Login[Login page / Supabase Auth]
  Login --> Session[Browser session in Supabase client storage]
  Session --> Attach[Function middleware attaches Bearer token]
  Attach --> Verify[Server middleware verifies claims when invoked]
  Browser[Browser database client] --> RLS[Supabase RLS policies]
  RLS --> DB[Supabase tables and storage]
  DB --> Outbox[Order email outbox]
  Outbox --> Server[Authenticated server function]
  Server --> Brevo[Brevo transactional email API]
```

**VERIFIED:** The UI auth context reads the current session and profile role; protected routes redirect anonymous users and hide admin content from non-admin users ([src/contexts/AuthContext.tsx:64](../src/contexts/AuthContext.tsx), [src/components/auth/ProtectedRoute.tsx:18](../src/components/auth/ProtectedRoute.tsx)). A function middleware extracts a Bearer token, calls Supabase `getClaims`, checks for a subject, and provides a user ID ([src/integrations/supabase/auth-middleware.ts:25](../src/integrations/supabase/auth-middleware.ts), [src/integrations/supabase/auth-middleware.ts:63](../src/integrations/supabase/auth-middleware.ts)). The notification server functions use that middleware; order-request emails require order ownership, while status emails and retries require admin role ([src/lib/order-email.functions.ts:1](../src/lib/order-email.functions.ts)). The global configured function middleware attaches the current token ([src/integrations/supabase/auth-attacher.ts:6](../src/integrations/supabase/auth-attacher.ts)).

**VERIFIED:** The original schema still contains a public profile SELECT policy and self-update policy without role restriction ([supabase/schema.sql:13](../supabase/schema.sql), [supabase/schema.sql:21](../supabase/schema.sql)). The new workflow migration replaces them with own/admin reads, column-limited profile updates, and a role-change trigger ([supabase/migrations/20261215000100_manual_order_workflow.sql:28](../supabase/migrations/20261215000100_manual_order_workflow.sql), [supabase/migrations/20261215000100_manual_order_workflow.sql:64](../supabase/migrations/20261215000100_manual_order_workflow.sql)). **NOT VERIFIED:** The owner-provided migration checks did not include an RLS or privilege-escalation test, so deployed profile exposure and role protection remain unconfirmed. UI admin protection is not the security boundary ([src/components/auth/ProtectedRoute.tsx:38](../src/components/auth/ProtectedRoute.tsx)). The server-only client expects `SUPABASE_SERVICE_ROLE_KEY` ([src/integrations/supabase/client.server.ts:8](../src/integrations/supabase/client.server.ts)); live secret exposure, JWT configuration, CORS and origin policy remain unchecked.

## 7. Analytics and AI summary

**VERIFIED:** Not present. No analytics formulas, LLM provider/model/prompt, token budget, or external transcript/text processing flow was found. There is no transcript data model in the schema ([supabase/schema.sql:1](../supabase/schema.sql)).

## 8. PDF export

**VERIFIED:** Not present. The package manifest includes chart/UI dependencies but no identified PDF export stack ([package.json:14](../package.json)). PDF render time is not applicable.

## 9. Frontend

**VERIFIED:** Screens cover storefront, about, products, guides, login, cart, order request, admin products, and admin order review ([src/routes/index.tsx:13](../src/routes/index.tsx), [src/routes/checkout.tsx:18](../src/routes/checkout.tsx), [src/routes/admin/orders.tsx:59](../src/routes/admin/orders.tsx)). Checkout uses responsive form and summary layouts and handles the submitted order response ([src/routes/checkout.tsx:94](../src/routes/checkout.tsx)). React Query drives admin products and orders. Cart state remains local ([src/routes/admin/products.tsx:2](../src/routes/admin/products.tsx), [src/routes/admin/orders.tsx:64](../src/routes/admin/orders.tsx), [src/contexts/CartContext.tsx:1](../src/contexts/CartContext.tsx)).

**VERIFIED:** Online payment is absent; checkout creates a manual-review request and states that payment is arranged outside the site ([src/routes/checkout.tsx:94](../src/routes/checkout.tsx), [src/routes/checkout.tsx:232](../src/routes/checkout.tsx)). Brevo sends admin/customer order messages from a server-only helper; the outbox records provider failures and the admin screen exposes retry for failed notices ([src/lib/order-email.server.ts:1](../src/lib/order-email.server.ts), [src/routes/admin/orders.tsx:195](../src/routes/admin/orders.tsx)). No successful email send has been measured because credentials and verified sender are not configured. Login uses Supabase Auth operations for sign-up and password sign-in ([src/routes/login.tsx:277](../src/routes/login.tsx), [src/routes/login.tsx:329](../src/routes/login.tsx)). **NOT VERIFIED:** Accessibility conformance, supported browsers, device testing, and runtime performance.

## 10. Quality assessment

Scores are a qualitative source review, not external certification.

| Area | Score / 5 | Evidence and reason |
|---|---:|---|
| Correctness | 3 | Checkout and admin review are implemented; owner-provided SQL Editor checks confirm selected workflow schema objects in hosted Supabase, but no end-to-end order test has been reported ([src/routes/checkout.tsx:66](../src/routes/checkout.tsx), [docs/LOCAL_DEVELOPMENT.md:11](LOCAL_DEVELOPMENT.md)). |
| Latency | NOT MEASURED | No live service or user-facing benchmark. |
| Accuracy | NOT APPLICABLE | No ASR/AI prediction feature. |
| Reliability | 2 | RPC makes reservation/decision atomic; order mail uses an outbox and manual retry, but no automatic worker or automated tests exist ([supabase/migrations/20261215000100_manual_order_workflow.sql:132](../supabase/migrations/20261215000100_manual_order_workflow.sql), [src/lib/order-email.server.ts:39](../src/lib/order-email.server.ts), [package.json:6](../package.json)). |
| Security | 2 | Migration adds profile hardening and server-authoritative order RPCs; selected hosted schema objects are confirmed by owner output, but RLS behavior remains untested ([supabase/migrations/20261215000100_manual_order_workflow.sql:28](../supabase/migrations/20261215000100_manual_order_workflow.sql), [docs/LOCAL_DEVELOPMENT.md:11](LOCAL_DEVELOPMENT.md)). |
| Privacy | 2 | Migration scopes profile access; no privacy/retention policy or live policy validation yet ([supabase/migrations/20261215000100_manual_order_workflow.sql:28](../supabase/migrations/20261215000100_manual_order_workflow.sql)). |
| Performance | NOT MEASURED | No production workload or benchmark. |
| Maintainability | 3 | Versioned migrations and workflow docs are present; database types remain an empty generated stub and migration tests are absent ([supabase/migrations/20261215000000_initial_schema.sql:1](../supabase/migrations/20261215000000_initial_schema.sql), [src/integrations/supabase/types.ts:1](../src/integrations/supabase/types.ts)). |
| Test coverage | 1 | No test script in package manifest ([package.json:6](../package.json)). |
| Observability | 2 | Error capture/logging exists but no operational metrics evidence ([src/server.ts:40](../src/server.ts)). |
| Documentation | 2 | Local workflow steps exist but deployment and backup guidance remain incomplete ([docs/LOCAL_DEVELOPMENT.md:1](LOCAL_DEVELOPMENT.md)). |
| Cost | NOT VERIFIED | Hosting/Supabase plan and transaction volume unknown. |

### Security findings

| ID | Severity | Location | Description | Reproduction / abuse path | Fix |
|---|---|---|---|---|---|
| S1 | High until RLS test | `supabase/schema.sql:21`; hardening in `supabase/migrations/20261215000100_manual_order_workflow.sql:64` | Baseline self-update policy does not constrain `role`. Owner confirms selected schema objects, but role escalation behavior was not tested. | On an isolated test user, attempt role update and verify it is rejected. | Run RLS test, then reconcile hosted migration history with CLI. |
| S2 | Medium until RLS test | `supabase/schema.sql:13`; replacement in `supabase/migrations/20261215000100_manual_order_workflow.sql:52` | Baseline allows public profile reads. Owner confirms selected schema objects, but deployed read policy was not tested. | Anonymous client selects profiles and verify no private profile rows are returned. | Test policy before real users. |
| S3 | Medium | `src/routes/checkout.tsx:66`; `src/lib/order-email.server.ts:1` | Order requests depend on unapplied/unverified SQL and configured Brevo credentials/sender. Email is attempted after RPC success and can fail independently; payment is manual. | Submit locally with valid Supabase, then test absent credentials/provider errors and verify the order remains reviewable. | Apply migrations locally; configure sender; test recovery and alerting. |
| S4 | Low for order totals | `src/contexts/CartContext.tsx:75`; `src/routes/checkout.tsx:66` | Cart display fields remain browser-controlled; order RPC accepts only product IDs and quantities and recalculates catalog price/stock. | Tamper with stored cart price; submitted order should still use database price after migration. | Preserve server-side authority; consider server-backed cart for cross-device continuity. |
| S5 | Low/Medium | `src/routes/admin/products.tsx:816`, `:885` | Image file picker has accept hint, but no visible byte-size/type validation before storage upload. | Admin can select oversized or non-image file through altered client request. | Validate MIME/signature and size server-side/storage policy; use image processing. |
| S6 | Not verified | `src/integrations/supabase/client.server.ts:9` | Server service-role key is powerful; code comments say server-only. No value is reproduced here. | Requires deployment/build artifact and secret-manager inspection. | Keep variable server-only, scan built client artifacts and deployment settings. |
| S7 | Not verified | `package-lock.json` | Dependency vulnerability status not checked; `npm audit`/`pip-audit` not run. | Run lockfile-aware advisory scanner with network and review exceptions. | Add automated dependency scanning and update policy. |
| S8 | Not observed | Routes and SQL reviewed | No raw SQL concatenation or transcript XSS path found; Supabase query builder is used. | Full dynamic input review still needed. | Continue parameterized query use and encode/render user content as text. |
| S9 | Not verified | Deployment configuration absent | Rate limiting, CORS/origin restrictions, CSP, and abuse protection cannot be confirmed. | Inspect hosting and Supabase project settings. | Add explicit origin/CSP and request abuse controls at edge/backend. |
| S11 | Medium | `src/lib/order-email.server.ts:88` | Admin order email includes customer name, phone, shipping address, items and total; these personal details are transferred to Brevo. No configured retention/privacy notice is evidenced. | Trigger a synthetic local order after configuring mail and inspect provider payload/settings. | Minimize email PII, document processor/retention, and provide consent/privacy notice before real customers. |
| S12 | Medium | `src/routes/checkout.tsx:66`; `src/lib/order-email.functions.ts:25` | No application-level per-user order/email rate limit is implemented. A signed-in user can create repeated distinct order requests and trigger admin notifications, consume stock and email quota. | Submit many distinct request IDs with available stock in an isolated local setup. | Add abuse throttling and pending-order caps; monitor provider quota. |
| S10 | Not applicable in current design | Product storage policy | Product images are intentionally public; signed URL expiry does not apply to the public URL flow ([supabase/schema.sql:80](../supabase/schema.sql)). | — | Keep only non-sensitive public assets in this bucket. |

### Reliability and debt

**INFERRED:** The cart can be lost on storage clearing/device change and does not reconcile across sessions because it only persists locally ([src/contexts/CartContext.tsx:67](../src/contexts/CartContext.tsx), [src/contexts/CartContext.tsx:93](../src/contexts/CartContext.tsx)). **VERIFIED:** Product image upload then database write is a multi-step operation with compensating storage removal on some failures, but no transaction spanning Supabase Storage and Postgres can be inferred ([src/routes/admin/products.tsx:184](../src/routes/admin/products.tsx), [src/routes/admin/products.tsx:202](../src/routes/admin/products.tsx)). **INFERRED:** A failure between successful upload and failed cleanup can leave orphaned objects. Restart behavior is primarily managed by browser session and Supabase; no server-side spool exists. Existing generated route tree should be regenerated by framework tooling, not hand-edited ([src/routeTree.gen.ts:1](../src/routeTree.gen.ts)).

## 11. Measured results

| Measurement | Result | Method / conditions |
|---|---|---|
| Test suite | NOT RUN: no test script or test framework declared | `package.json` scripts inspected ([package.json:6](../package.json)). |
| Lint | FAIL: 5,960 problems reported (5,951 errors, 9 warnings) | `rtk npm run lint` after current changes; output is dominated by Prettier quote/line-ending/formatting violations. No autofix run. |
| Build | PASS (exit code 0) | `rtk npm run build`; Vite client and SSR builds completed after the current code changes. |
| VRAM/CPU/audio/streaming | NOT APPLICABLE | No local inference/audio subsystem. |
| Browser request latency / throughput | NOT MEASURED | No configured service/replay. |
| PDF render / DB flush | NOT APPLICABLE / NOT MEASURED | No PDF export; live database unavailable. |
| Transcription/language accuracy | NOT APPLICABLE | No transcription feature or evaluation set. |

**VERIFIED:** `rtk npx eslint src/routes/checkout.tsx src/routes/admin/orders.tsx src/lib/order-email.functions.ts src/lib/order-email.server.ts` reports no issues; `rtk npm run build` completed successfully (client, SSR, Nitro); and `rtk git diff --check` is clean. **NOT VERIFIED:** Supabase integration replay, database write latency, SQL migration validity against PostgreSQL, and real browser UX require local services. The project `.env` was intentionally not printed or included in the report.

## 12. Limitations and known issues

**VERIFIED:** Manual order request UI, database functions, and Brevo transactional email integration are present; payment capture, inventory movement history, and full business analytics are not present ([src/routes/checkout.tsx:67](../src/routes/checkout.tsx), [src/routes/admin/orders.tsx:195](../src/routes/admin/orders.tsx), [src/lib/order-email.server.ts:1](../src/lib/order-email.server.ts)). Mail credentials/sender are not configured in the repository. The owner reports applying the migration to hosted Supabase, but no end-to-end order or mail delivery test has been reported ([docs/LOCAL_DEVELOPMENT.md:3](LOCAL_DEVELOPMENT.md)). The app has no audio, ML, PDF export, or real-time session feature. **INFERRED:** Cart continuity is limited because contents remain browser-local ([src/contexts/CartContext.tsx:75](../src/contexts/CartContext.tsx)).

## 13. Operations

**VERIFIED:** Manifest scripts are `dev`, `build`, `build:dev`, `preview`, `lint`, and `format`; there is no test or migration script ([package.json:6](../package.json)). Supabase variables referenced by code are `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `VITE_APP_URL` ([src/integrations/supabase/client.ts:8](../src/integrations/supabase/client.ts), [src/integrations/supabase/client.server.ts:9](../src/integrations/supabase/client.server.ts), [src/routes/login.tsx:116](../src/routes/login.tsx)).

**VERIFIED:** Local setup and manual order walkthrough are documented in [docs/LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md); a names-only template exists at `.env.example`. The template includes Brevo order-mail server variables ([.env.example:1](../.env.example)). **NOT VERIFIED:** Setup cannot yet be executed in this environment because Supabase CLI, Docker, and `psql` are unavailable. Do not push the initial baseline migration to a populated project without reconciling migration history. No monthly cost estimate is defensible without hosting tier, database/storage use, and order traffic.

## 14. Recommendations

| Priority | Work | Why | Effort | Risk |
|---|---|---|---|---|
| P0 | Apply and integration-test the profile and order migrations locally; verify role escalation is blocked and customer data is scoped | Migration code is written but not executed; baseline policies remain unsafe until applied ([supabase/migrations/20261215000100_manual_order_workflow.sql:28](../supabase/migrations/20261215000100_manual_order_workflow.sql), [docs/LOCAL_DEVELOPMENT.md:11](LOCAL_DEVELOPMENT.md)) | M | Incorrect policy edits can block access or expose data; stay on disposable local DB first. |
| P0 | Apply and integration-test Brevo order mail/outbox, including failure/retry and privacy handling | Code is present, but credentials, verified sender, PostgreSQL execution, and delivery have not been checked ([src/lib/order-email.server.ts:39](../src/lib/order-email.server.ts), [docs/LOCAL_DEVELOPMENT.md:31](LOCAL_DEVELOPMENT.md)) | M | Provider quotas and delivery failures; keep order state authoritative if email is delayed. |
| P0 | Add order submission throttling and pending-order abuse controls | Each distinct authenticated request can reserve inventory and generate a provider email attempt ([supabase/migrations/20261215000100_manual_order_workflow.sql:132](../supabase/migrations/20261215000100_manual_order_workflow.sql)) | M | Avoid blocking legitimate customers; tune using observed traffic. |
| P0 | Add privacy, consent, retention, deletion, and customer support policies before real users | No policy evidence in repository; profiles/orders involve personal data ([supabase/schema.sql:2](../supabase/schema.sql), [supabase/schema.sql:167](../supabase/schema.sql)) | M | Requires business/legal decisions. |
| P1 | Persist carts server-side or clearly communicate guest/session behavior; recompute totals on backend | Current local cart is client-controlled ([src/contexts/CartContext.tsx:67](../src/contexts/CartContext.tsx)) | M | Data migration and merge semantics. |
| P1 | Add tests for RLS, auth, concurrent stock reservation, idempotency, decline restoration, and checkout; make lint pass | No test script; lint fails on repository formatting ([package.json:6](../package.json)) | M | Test fixtures need isolated Supabase. |
| P1 | Add upload limits/content validation and orphan cleanup | Storage and DB operations can partially succeed ([src/routes/admin/products.tsx:184](../src/routes/admin/products.tsx)) | M | Image processing/storage changes. |
| P2 | Add monitoring, structured redacted error reporting, CSP and rate limits | Deployment protections and operational metrics are unverified ([src/server.ts:40](../src/server.ts)) | M | Provider-specific integration work. |
| P2 | Establish pinned toolchain, migration history, environment template with names only, and setup/restore docs | Current setup/reproducibility evidence is incomplete ([package.json:6](../package.json), [supabase/schema.sql:1](../supabase/schema.sql)) | M | Ongoing maintenance. |

Scaling path: move checkout/cart authority into backend transactions first; then add inventory reservation and idempotent payment webhooks; scale web replicas independently from Supabase and review connection/pooling limits. GPU sharing/model upgrade/evaluation plans are not applicable. Add synthetic seed data, RLS integration tests, dependency scanning, error/latency dashboards, and checkout funnel monitoring before launch.

## Appendix

### A. Environment variable names

No values are included. Purpose/requiredness are based on access sites; exact deployment defaults are not available.

| Name | Purpose | Required | Default |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Browser Supabase endpoint | Required for client build/runtime unless SSR `SUPABASE_URL` fallback applies | None in code ([src/integrations/supabase/client.ts:8](../src/integrations/supabase/client.ts)) |
| `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ANON_KEY` | Browser publishable/anon key | One required for browser client | None in code ([src/integrations/supabase/client.ts:9](../src/integrations/supabase/client.ts)) |
| `SUPABASE_URL` | Server endpoint and middleware | Required for server middleware/client | None ([src/integrations/supabase/auth-middleware.ts:12](../src/integrations/supabase/auth-middleware.ts)) |
| `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY` | Server auth middleware publishable key | One required when middleware invoked | None ([src/integrations/supabase/auth-middleware.ts:13](../src/integrations/supabase/auth-middleware.ts)) |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged server-side Supabase client | Required only if admin client is used | None ([src/integrations/supabase/client.server.ts:10](../src/integrations/supabase/client.server.ts)) |
| `VITE_APP_URL` | Auth redirect origin | Optional; login code falls back to browser origin | Browser origin if available ([src/routes/login.tsx:116](../src/routes/login.tsx)) |
| `BREVO_API_KEY` | Server-side Brevo transactional API credential | Required to send order notices | None ([src/lib/order-email.server.ts:78](../src/lib/order-email.server.ts)) |
| `ORDER_ADMIN_EMAIL` | New-order notification recipient | Required to send admin notices | None ([src/lib/order-email.server.ts:77](../src/lib/order-email.server.ts)) |
| `ORDER_FROM_EMAIL`, `ORDER_FROM_NAME` | Verified sender identity/name | Email required; name optional | Name falls back to JalPearl ([src/lib/order-email.server.ts:79](../src/lib/order-email.server.ts)) |

**VERIFIED:** `.env.example` contains names and blank values only. A local `.env` may contain private configuration; it was not read or copied into this report.

### B. Dependency table

**VERIFIED:** Direct dependencies and declared ranges are listed in `package.json:14` and `package.json:70`. This report does not repeat the full manifest; section 3 lists the direct runtime dependencies relevant to the architecture. Exact resolved versions and license obligations are **NOT VERIFIED**; inspect `package-lock.json` with a lockfile-aware license and vulnerability scanner.

### C. Commands used

- `rtk rg --files -g '!node_modules' -g '!dist' -g '!.output' -g '!.tanstack'` — source inventory.
- `rtk git status --short` — pre-existing working-tree state.
- `rtk npm run lint` — lint result recorded above.
- `rtk npx eslint src/routes/checkout.tsx src/routes/admin/orders.tsx src/lib/order-email.functions.ts src/lib/order-email.server.ts` — no issues in changed order/email modules.
- `rtk npm run build` — passed (exit code 0), client and SSR bundles emitted.
- `rtk rg -n 'createFileRoute|CREATE TABLE|CREATE POLICY|CREATE TYPE|useMutation|VITE_|SUPABASE_|localStorage|dangerouslySetInnerHTML|export const Route|createStartHandler' src supabase package.json vite.config.ts` — citation discovery.

### D. Open questions and unverified items

- Is the profile policy currently deployed, and can an ordinary user update `role` in the live project? Requires staging/live RLS test.
- What is the production Supabase project configuration, hosting provider, domain allowlist, CORS/CSP/rate limiting, backup policy, and secret scope? Requires deployment access.
- What are lock-resolved dependency versions and current advisory/license findings? Requires lockfile audit tooling.
- Have migrations been applied and tested in local PostgreSQL? Requires Supabase CLI and Docker.
- Are Brevo credentials and sender-domain verification configured, and do Auth SMTP and order emails deliver? Requires account/DNS configuration and synthetic end-to-end mail test.
- What are the production deployment settings and existing migration history? Requires project access before any remote migration.
- What test/e2e coverage exists outside this repository? Requires CI/project evidence.
- What are accessibility/browser support expectations and observed performance? Requires browser and target device testing.
- Who is responsible for order fulfillment, payments, personal-data retention/deletion, privacy notice, and customer consent? Requires product/business owner answers.

**Confidence:** High for source-level order/authorization logic and generated client/server builds; moderate for migration design pending PostgreSQL execution; low for deployment, mail delivery, dependency advisories, and production performance because those services were unavailable or not configured.
