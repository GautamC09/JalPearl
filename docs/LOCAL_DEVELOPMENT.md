# Local development

The intended development setup is to run the **frontend/server app locally** and connect it to the existing hosted Supabase project. This does not require Docker or a local database. The hosted project already had the original seven application tables, and the owner confirmed that the manual-order columns and outbox table appeared after running the workflow migration in the Supabase SQL Editor. Do not run the initial-schema migration against that hosted project: it creates those tables from scratch.

## Prerequisites

- Node.js and npm (the checked-in `package-lock.json` supports `npm ci`).
- Browser and local environment variables populated from the hosted Supabase project settings. Never commit credentials.

## Run the app locally against hosted Supabase

1. Install project dependencies with `npm ci`.
2. Set server-only `SUPABASE_URL` and `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`) from the hosted project's API settings, `APP_URL` to the app's canonical origin, and a random `SESSION_SECRET` of at least 32 characters. Supabase credentials are no longer sent to browser code. The auth session is encrypted in an HttpOnly cookie by the TanStack Start session manager ([src/integrations/supabase/session.server.ts](../src/integrations/supabase/session.server.ts), [.env.example:10](../.env.example)). Keep the same session secret across server restarts; rotating it signs out existing sessions.
3. Set `VITE_APP_URL` and `APP_URL` to the app origin (`http://localhost:8080` locally and the canonical HTTPS origin in production), then start the local app with `npm run dev` and open `http://localhost:8080`. Add the matching callback origin to Supabase Auth's redirect allowlist.
4. For order mail, separately configure server-only `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY`, `ORDER_ADMIN_EMAIL`, and `ORDER_FROM_EMAIL`. The service role key and Brevo key must never use a `VITE_` prefix ([src/lib/order-email.server.ts:31](../src/lib/order-email.server.ts), [.env.example:6](../.env.example)).

### Optional: Auth CAPTCHA with Cloudflare Turnstile

1. Create a Turnstile widget in Cloudflare and allow the local hostname `localhost` (and `127.0.0.1` if you use it). Put its **site key** in `VITE_TURNSTILE_SITE_KEY`; this key is public and is only used to render the browser challenge ([.env.example:6](../.env.example), [src/components/auth/TurnstileWidget.tsx:1](../src/components/auth/TurnstileWidget.tsx)).
2. In Supabase Dashboard, open Auth CAPTCHA settings, select Cloudflare Turnstile, and save the corresponding **secret key** there. Never place that secret in a `VITE_` variable or commit it. Supabase must validate the token; adding the widget alone does not enable server-side protection.
3. Restart the local dev server after changing the site key. When configured, signup, password sign-in, confirmation resend, and reset-link requests require a fresh challenge token; password recovery itself does not send an email and does not use CAPTCHA ([src/routes/login.tsx](../src/routes/login.tsx)). With no site key, the widget is hidden and CAPTCHA is not active.

**Important:** with these settings, local UI actions use the hosted database. Product, account, and order changes are real changes to that project. Do not submit test orders until you have set each product's actual `stock_quantity`; the migration defaulted existing rows to zero ([supabase/migrations/20261215000100_manual_order_workflow.sql:5](../supabase/migrations/20261215000100_manual_order_workflow.sql)).

### Optional: run a fully local Supabase stack

This separate mode needs Supabase CLI and Docker Desktop. Run `supabase start`, then `supabase db reset` only against the local disposable stack to apply the versioned migrations. The reset drops and recreates that **local** database. Set the app environment to the local URL and keys printed by `supabase start`. The initial schema has no catalog seed rows; create a local admin profile through trusted local setup and add test products with test stock. Never point a reset command at the hosted project.

## Manual order workflow

1. Register and sign in as a customer.
2. Add products with available inventory to the cart and submit **Request order**.
3. The database RPC validates the details and product quantities, uses catalog prices, reserves stock, and creates a `pending_review` order.
4. Sign in as an admin provisioned in the selected Supabase project and open **Admin → Orders**. Accepting keeps the reservation; declining returns the stock.
5. Payment remains manual. The admin dashboard shows notification status and allows retrying failed mail; no online payment is taken.

## Brevo email setup

- Copy `.env.example` to a local environment file and set `BREVO_API_KEY`, `ORDER_ADMIN_EMAIL`, and `ORDER_FROM_EMAIL`. `ORDER_FROM_EMAIL` must be a verified sender for an authenticated domain. Keep `BREVO_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` server-only; never prefix them with `VITE_`.
- New order requests send an admin notification. Admin accept/decline actions send the customer an email using the account email in the owner's profile. Delivery attempts are recorded in `order_email_outbox`; failed attempts can be retried from **Admin → Orders**.
- Supabase Auth registration, confirmation, and password-reset email still comes from Supabase Auth, configured to use Brevo SMTP. In Supabase Auth SMTP settings, use the Brevo SMTP relay host `smtp-relay.brevo.com`, port `587`, the SMTP login, and an SMTP key (not the Brevo API key). Authenticate the sender domain and use a verified sender. Supabase's custom SMTP rate limit defaults to 30 auth emails/hour; adjust it in Auth rate-limit settings if required. See [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and [Brevo SMTP setup](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP).
- Brevo currently lists 300 sends/day on its free plan. This plan and its limits can change; see [Brevo free-plan limits](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan). The free allowance is shared by Auth and order messages.

## Checks

- `npm run build` builds browser and server bundles.
- `npm run lint` currently reports widespread Prettier errors in the pre-existing project files.
- No automated test script is currently defined. The SQL functions still need integration tests against a local PostgreSQL instance, including concurrent stock requests, duplicate request IDs, unauthorized calls, and decline stock restoration.
