# SIZA Decisions Log

This is a dated, append-only log of owner directives, architecture determinations, and operational decisions.

---

### 2026-11-17: Phase B Host Card Payments Intentionally Dormant
- **Decision:** Phase B host card payments and escrow ledger are intentionally dormant. Paystack has not approved the owner's application. Nothing may collect or hold host funds until the owner provides explicit written authorization.
- **Enforcement:** Added `PHASE_B_ENABLED` environment flag (default OFF). When off, `/api/webhooks/paystack` returns HTTP 404 immediately before reading the body or touching the database.
- **Mock Guard:** The mock payment provider is strictly disallowed in production or when `NODE_ENV !== "test"`.

### 2026-11-17: Migration `20261117010000_payment_webhook_rate_limit.sql` Status
- **Status:** Unapplied on live Supabase.
- **Requirement:** Migration `20261117010000_payment_webhook_rate_limit.sql` adds the dedicated `payment_webhook` rate-limit bucket. It has NOT been applied to the live Supabase project and MUST be applied before `PHASE_B_ENABLED` is ever set to `true`.

### 2026-11-07: Helper Subscriptions via Yoco Payment Link (Fixed R120 Fee)
- **Decision:** Helper monthly subscriptions are standardized onto a hosted Yoco payment link (`https://pay.yoco.com/siza`) at a fixed fee of R120/month (12,000 cents). Helpers submit their payment reference in-app or via WhatsApp, and the owner/admin clears the payment manually.
- **Separation:** This Phase A helper subscription flow is live and operates completely independently of host marketplace card payments.

### 2026-11-17: Communication & Decision Recording Protocol
- **Rule:** When the owner makes a decision in chat, record it in `docs/DECISIONS.md` before any other work.

### 2026-11-18: Helper Onboarding Draft Storage & ID Number Privacy
- **Decision:** The helper onboarding questionnaire draft preserves form progress (step, dateOfBirth, suburbs, services, referenceName, referencePhone) in localStorage across page refreshes.
- **Privacy Enforcement:** `idNumber` is sensitive South African National ID data and must NEVER be written to or retained in localStorage. When restoring drafts, any legacy `idNumber` present in localStorage is immediately purged from storage.
- **Hydration Safety:** Drafts are restored post-mount so that the initial server and client render agree identically on `EMPTY_FORM`, preventing React hydration mismatches.

### 2026-11-19: React Strict Mode and CSP Post-Pilot Review
- **Decision:** Maintain `reactStrictMode: false` and the current Content Security Policy (CSP) unchanged throughout the pilot deployment.
- **Reasoning for `reactStrictMode: false`:** Kept false for the pilot to prevent double-invocation of effects in development and avoid lifecycle friction with animation and carousel libraries (GSAP, Embla Carousel) while validating core marketplace flows.
  - *Known Risk:* Components could conceal subtle effect cleanup bugs or memory leaks not surfaced in single-render lifecycles. To be re-enabled and audited after the pilot.
- **Reasoning for CSP:** The current CSP allows `'unsafe-inline'` styles and scripts to support existing component styles, Cloudflare Turnstile, and theme management scripts without custom nonce plumbing.
  - *Known Risk:* Allowing `'unsafe-inline'` scripts reduces defense-in-depth against cross-site scripting (XSS). To be migrated to a strict nonce-based or hash-based CSP after the pilot once infrastructure stabilizes.

### 2026-11-28: Split-Fee Yoco Commitment Checkout, R100 No-Show Shield & Helper R60/Month
- **Decision:** Owner authorized live Yoco split-fee commitment checkout (15% platform fee + R100 refundable host commitment deposit paid upfront via Yoco; 100% helper wage + transport paid in cash on-site), `host_wallet_credits`, `helper_ledger_entries`, 4-point objective no-show shield (100m geofence, 15-min countdown, in-app contact, live camera photo), "First 2 jobs free, then R60/month" helper subscription, and Sign in with Apple.
- **Enforcement:** Bookings remain in `pending_payment` until Yoco webhook confirms `payment.succeeded`; Svix/HMAC signature verified against `YOCO_WEBHOOK_SECRET`; all ledger and wallet entries use `idempotency_key` and integer cents.
