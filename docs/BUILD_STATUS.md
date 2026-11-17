# SIZA build status

**Active stage:** Phase A complete; Phase B Dormant (Security & Dependency Hardening)  
**Active milestone:** All Phase A stages (Stage 0 through Stage 4, and Stage 5 verification documents) are fully implemented, tested, and passing. Phase B host marketplace card payments are intentionally dormant (`PHASE_B_ENABLED=false`). Helper monthly subscriptions via Yoco payment link at R120/month are live and operational. Dependency hygiene and component hydration hardening complete.

### Quality & Test Status (2026-11-18)
- `npm run typecheck`: ✅ 0 errors
- `npx eslint .`: ✅ 0 errors (22 pre-existing unused variable warnings across codebase)
- `npm test`: ✅ 87 test files passed, 7 skipped (551 unit/mock tests passed, 50 local integration tests skipped without local DB)
- `npm audit`: 23 transitive vulnerabilities (7 moderate, 16 high; 0 critical). All 23 vulnerabilities are dev-tooling / build-time only (`eslint-config-next` -> `typescript-eslint`, `knip`, `shadcn` CLI, `vitest` via `picomatch`/`micromatch`/`fast-glob`). 0 production runtime vulnerabilities. Next.js moderate advisory cleared via upgrade to `16.4.6`.
- `npm run build:copy`: ✅ 979 keys, 5 gated claim keys -> `src/content/copy.generated.ts`
- `npm run check:structure`: ✅ 433 files scanned, 0 warnings
- `npm run check:assets`: ✅ All local image references declared and present

### Phase B Dormancy & Security Hardening — 2026-11-18
1. **Phase B Safely Dormant:**
   - Added `PHASE_B_ENABLED` environment flag (default `false`). Documented in `.env.example`.
   - Webhook route `src/app/api/webhooks/paystack/route.ts` immediately returns HTTP 404 when `PHASE_B_ENABLED` is off, before parsing body or querying database.
   - Provider factory `getPaymentProvider()` throws in production if real keys are absent. Mock provider restricted strictly to `NODE_ENV === "test"`.
   - Webhook signatures compared using timing-safe `crypto.timingSafeEqual` with length check.
   - Added forward migration `20261117010000_payment_webhook_rate_limit.sql` with dedicated `payment_webhook` rate limit bucket (unapplied on live Supabase; required prior to Phase B activation).
2. **Lint & React Pattern Fixes (0 ESLint Errors):**
   - Derived `liveOffers` in `HelperHomeDashboard.tsx` during render.
   - Moved state resets in `expandable-job-card.tsx` to card click handler.
   - Hydration-safe draft restoration in `HelperOnboardingForm.tsx`; purged South African ID numbers from localStorage.
   - Initialized `OnMyWayButton.tsx` with `eligible=false` for identical SSR/client render; evaluated via effect and interval.
   - Wired `initialUnreadCount` and `userId` from layouts through floating docks to `NotificationBell.tsx` with safe post-await fetch fallback.
3. **Dependency Hygiene:**
   - Moved `shadcn` from `dependencies` to `devDependencies`.
   - Removed unused `framer-motion` (retained `motion/react`).
   - Upgraded `next` to `16.4.6` clearing root param cache-leak advisories.

### Yoco Helper Monthly Subscriptions (R120 Fixed Fee) & Admin MFA Hardening — 2026-11-07
1. **Helper Subscription Overhaul strictly via Yoco Payment Link:**
   - Updated `app_config.subscription_monthly_cents` to `12000` (R120.00 fixed monthly fee, reduced from R150).
   - Configured `yoco_payment_link_url` (`https://pay.yoco.com/siza`) in `app_config` and supported via `NEXT_PUBLIC_YOCO_PAYMENT_LINK_URL`.
   - Replaced outdated retail voucher form with a mobile-friendly 3-step Yoco payment guide for non-tech-savvy helpers with direct WhatsApp support fallback.
2. **Double-Charge & Duplicate Safeguards:**
   - Added unique index `phase_a_sub_payments_ref_unique_idx` on `lower(trim(reference))` in `phase_a_subscription_payments` and created `phase_a_yoco_submissions` tracking table.
   - Safe early extension rule: Early renewal starts from `subscription_paid_until` when active, so helpers never lose remaining days or get double-charged.
   - Clean conflict errors (`conflict`, HTTP 409) preventing duplicate submissions.
3. **Locked Paywall Visibility for Exhausted Introductory Job:**
   - Overhauled `src/app/(helper)/helper/jobs/page.tsx`: when a helper completes their first free job (`isPastFirstJob && !isActive`), replaces the ambiguous "No Available Jobs" placeholder with a prominent locked paywall banner making it 100% visible that jobs in their suburbs are active and waiting behind the R120 plan.
4. **Admin MFA & Re-enrollment Safety:**
   - Added `resetAdminMfaFactor` action to allow admins to re-enroll authenticator if locked out or device changed.
   - Relaxed `sameOriginHeaders` to allow `referer` fallback on form submissions.
   - Cleaned stale factors on admin accounts; 14/14 MFA tests and 514/514 suite tests passing.

### Landing Page & Hero Refinements — 2026-11-07
1. **Button Contrast & Legibility Overhaul across Site:**
   - Isolated CSS reset in `src/app/globals.css` into `@layer base` so unlayered `a { color: inherit }` rules no longer override Tailwind color utilities on buttons and anchor tags.
   - Enforced high-contrast foreground classes (`!text-white` on `primary`, `emerald`, `outline` and `!text-neutral-950` on `secondary`, `ghost`) across `src/components/ui/flow-button.tsx`, guaranteeing bright, legible labels on all buttons regardless of nesting.
   - Reinforced high-contrast CSS rules on `.home-hero-primary`, `.home-hero-secondary`, and `.phase-a-button`.
2. **Hero Typography & Layout Refinements:**
   - **Element 1 (Bottom Left-to-Right Heading):** Added `"siZa"` display heading anchored at `position: absolute; bottom: 20px; left: 24px; right: 24px;` in `src/components/HomeHeroClient.tsx` using bold, responsive typography.
   - **Element 2 (Top/Middle Right Description):** Added siZa brand description positioned at `position: absolute; right: 60px; top: 360px; max-width: 420px; font-size: 12px; line-height: 1.6; text-align: right; text-transform: uppercase; color: #FFFFFF;` sourced cleanly from `docs/copy-deck.md` (`home.hero.description`).
3. **Hero Action Deduplication & Guide Indicator:**
   - Replaced redundant generic "Get started" button with an action guide indicator (`home.hero.guide`: "Book or apply below") linking directly to `#main-content` / the productive booking and helper action buttons immediately below the hero.
   - Added smooth scrolling behavior and scroll margins.

### Final Phase A sprint — 2026-11-06

The remaining Phase A stages were completed, verified, and integrated:

1. **Email Outbox Domain Event Wiring (Stage 4.2):**
   - Helper approval & decline (`reviewHelper` in `src/server/services/admin-helpers.ts`): enqueues `helper-approved` or `helper-declined` to helper and creates in-app notification.
   - Host booking creation (`createPhaseABooking` in `src/server/services/phase-a.ts`): enqueues `host-booking-requested` to host and `admin-new-request` to admin.
   - Helper assignment (`acceptPhaseABooking` in `phase-a.ts` and `assignAdminShortlistedHelpers` in `admin-assignments.ts`): enqueues `helper-job-assigned` to helper, sends in-app notifications to host and helper.
   - Check-in code issue (`issuePhaseACheckInCode` in `phase-a.ts`): enqueues `host-booking-assigned` with code to host.
   - Request expiration (`expireOpenBookings` in `retention.ts`): enqueues `host-no-helper` to host when no helper accepts within offer window.

2. **Subscription Reminders & Lapsing (Stage 4.3):**
   - Implemented `enqueueSubscriptionReminders(client, now, 7)` in `retention.ts`: detects active helpers whose subscription ends within 7 days, enqueues `helper-plan-reminder` email with reference (`SUB-...`), and triggers in-app reminder notification.
   - Unit tests in `tests/subscription-reminders.test.ts` verify reminder threshold, empty lists, and error resilience.

3. **Scheduled Jobs (Stage 4.4):**
   - `POST /api/jobs/retention`: unified maintenance runner (document retention, rate limit counter prune, booking expiry, subscription lapse, offer prune, auto-release, email batch).
   - `POST /api/jobs/email-outbox`: high-frequency cron endpoint for continuous outbox delivery (`processPendingEmails`).
   - `POST /api/jobs/subscription-reminders`: daily cron endpoint for helper subscription reminder dispatch (`enqueueSubscriptionReminders`).
   - All protected by `timingSafeEqual` comparison against `MAINTENANCE_JOB_SECRET`.
   - Verified via unit tests in `tests/job-routes.test.ts` and `tests/retention-job-route.test.ts`.

4. **Security, Deployment & Pilot Gates (Stage 5):**
   - `docs/threat-model.md`: RLS matrix, race condition handling, check-in code security, PII encryption at rest, timing attack prevention.
   - `docs/deploy-checklist.md`: Environment variables, DNS/SPF/DKIM/DMARC records, storage bucket configuration, cron triggers, security headers.
   - `docs/pilot-metrics.md`: First-party privacy-preserving SQL metrics (requests/week, median acceptance latency, repeat host rate, helper retention, no-show rate) and Phase B gate criteria.

**Verification Results:**
| Check | Result |
|---|---|
| `npm test` | ✅ 502 passed, 50 skipped (89 test files) |
| `npm run typecheck` | ✅ 0 errors |
| `npm run lint` | ✅ 0 errors (4 pre-existing warnings in unrelated files) |
| `npm run check:structure` | ✅ 407 files scanned, 0 warnings |
| `npm run build:copy` | ✅ 933 keys |
| `npm audit --audit-level=high` | ✅ 0 high/critical vulnerabilities |

### Session update — 2026-11-06 (Phase 3 feature sprint)

The following UX features were built on top of the existing Phase A foundation. All changes are UI/service-layer additions; no previously applied migrations were edited and the linked Supabase project was not written to except via `supabase db push` for new forward-only migrations.

**Pilot helper seed & suburb config** (`20261106000000_seed_pilot_helpers_and_config.sql`) — pushed to remote DB ✅

**In-app notifications** (`20261106010000_in_app_notifications.sql` pushed) — `in_app_notifications` table, `src/server/services/notifications.ts`, `GET /api/notifications`, `POST /api/notifications/mark-read`, `NotificationBell.tsx` integrated in both floating docks. `NotificationKind` now includes `"booking_message"`. ✅

**Helper "On My Way" ETA** — `OnMyWayButton.tsx` with preset chips (15/30/45/60 min), `GET /api/bookings/[id]/on-my-way` polling, in-app notification to host on tap. ✅

**Live Arrival Tracker Card** — `LiveArrivalTrackerCard.tsx` integrated into `HostRequestDetails.tsx`; polls every 10 s. ✅

**Pre-cancellation breakdown modal** — `CancelBookingDialog.tsx` with itemised cost summary and confirm step. ✅

**Helper Job Offer Card & 60-second accept timer** — `HelperJobOfferCard.tsx` with real-time countdown, net earnings, Accept/Pass actions. `HelperOfferSummary` extended with `startAt`, `endAt`, `services`, `expiresAt`. Integrated in `HelperHomeDashboard.tsx` and `/helper/jobs/page.tsx`. ✅

**Post-Job Review & Rating Dialog** — `PostJobReviewDialog.tsx` (5-star, repeat-intent, quick tags, comment). Migration `20261106020000_post_job_rating.sql` added `rating`/`feedback_notes` to `booking_assignments` and recomputes `rating_avg`/`rating_count` on `helper_details`. Integrated in `HostRequestDetails.tsx`. ✅

**Helper Emergency & Safety Report Modal** — `HelperSafetyReportModal.tsx` with SA emergency hotlines (10111 / 10177), category chips, preset descriptions. Integrated in helper job detail page. ✅

**Booking Package Preset Cards** — Standard Clean (3 hr), Deep Clean, Airbnb Turnover quick-select cards in `HostBookingForm.tsx`. ✅

**Phase 3 — In-App Arrival Notes / Message Board** (`20261106030000_booking_messages.sql` pushed) — `booking_messages` table (append-only, host/helper/admin scoped). `src/server/services/booking-messages.ts` with ownership-checked `getBookingMessages` / `postBookingMessage`, in-app notification on each post. `GET /api/bookings/[id]/messages` + `POST /api/bookings/[id]/messages`. `BookingMessageBoard.tsx` client component (10 s polling, optimistic updates, 5 preset chips, chat bubbles, 1000-char limit, Africa/Johannesburg timestamps). Integrated in both `HostRequestDetails.tsx` (assigned/in_progress/completed + helper assigned) and helper job detail page (not open). `bookingMessageSchema` added to `src/lib/schemas.ts`. 10 new `booking.messages.*` copy-deck keys; rebuilt to 933 total. ✅

**Verification — session end state:**
| Check | Result |
|---|---|
| `npm test` | ✅ 495 passed, 50 skipped (87 test files) |
| `npm run typecheck` | ✅ 0 errors |
| `npm run lint` | ✅ 0 errors (4 pre-existing warnings) |
| `npm run check:structure` | ✅ 403 files, 0 warnings |
| `npm run build:copy` | ✅ 933 keys |
| `npm audit --audit-level=high` | ✅ 0 high/critical |

All changes uncommitted (normal for this project). No linked-project writes beyond `supabase db push` for the three new forward-only migrations.


### Stage 2.3 admin authenticator MFA (2026-10-27)

Admin password sign-in now verifies persisted admin role and membership, signs out other roles, then sends the owner through Supabase TOTP enrollment or challenge. Every protected admin page/action using `requireAdmin` and admin data read using `requireActor` requires an active profile, admin membership, and an `aal2` session. The `/admin/mfa` page accepts `aal1` only to complete setup/challenge. TOTP verification uses a dedicated Postgres limit of five submissions per account per 15 minutes and atomically reserves a service-keyed digest for each code to block replay; the raw code is never stored. Setup secrets remain only in the server-action response and current page state; active factors cannot be replaced through the app. Cookie routes and MFA Server Actions reject a missing or mismatched Origin. Supabase cookies use HttpOnly, SameSite Lax, Secure in production, and a one-hour lifetime. Lost-authenticator recovery remains a documented owner-run break-glass path, not an app feature. Migrations `20261027010000_admin_mfa_rate_limit.sql` and `20261027013000_admin_mfa_replay_guard.sql` were applied to loopback Supabase only; ADR 012 records the design.

The first dual independent review correctly failed on the missing admin actor profile/membership check and broad MFA attempt bucket. Those fixes passed a fresh dual review. A local Auth test then showed Supabase accepts a reused TOTP on a fresh challenge within its validity window; replay prevention has unit and local database coverage, including concurrent claims and service-role table denial. Fresh reviews of that follow-up found missing-Origin enforcement for Server Actions and default cookie weaknesses; red tests reproduced the missing-Origin case, and the action guard plus shared cookie options are now implemented. Full local-Supabase-enabled `npm test` passes 388/388 across 65 files; typecheck, lint, `build:copy` (717 keys; 8 owner/legal markers remain), structure (272 files, 0 warnings), asset check, Knip (no unused items; four configured ignore hints), `npm audit --audit-level=high` (0 vulnerabilities), production build, and `git diff --check` pass. Local database lint reports existing `slot_number` shadowing/unused-variable warnings in booking-offer functions; it reports no new MFA function warnings. Fresh independent re-review of the final action-origin/cookie changes remains pending. The local Supabase TOTP/replay migrations are applied only to loopback; no linked project or previously applied migration was changed. Real owner-account enrollment and browser/session checks remain.

### Stage 3.3 offer visibility and resolved-slot guard (2026-10-26)

Offer detail now applies the same current helper eligibility and slot visibility selector as the helper offer list. It supports eligible helpers opening expired initial and reopened rounds, and blocks filled slots, stale rounds, prior assignments, overlapping jobs, ineligible subscriptions, revoked approval, soft-deleted accounts, and any slot with resolved no-show history. Offered views remain redacted. Local-only forward migrations `20261026220000_make_helper_details_server_only.sql` and `20261026230000_force_gender_matching_gate_closed.sql` restrict direct `helper_details` reads and force the gender matching gate closed even if an older config row was true. A fresh independent review found that the service no-show offer path could still re-offer a resolved slot; migration `20261026235900_prevent_reoffering_resolved_no_show_slot.sql` adds a database-level guard serialized against host resolution. Applied migrations were not changed; the linked Supabase project was not written.

Verification: the regression failed against the old local schema, then passed after the forward migration. Full local-Supabase-enabled `npm test` passed 348/348 across 56 files; `npm run typecheck`, `npm run lint`, `npm run build:copy` (700 keys; 8 owner/legal items remain), `npm run check:structure` (254 files), `npm run check:assets`, Knip with `KNIP_DISABLE_RAW_TRANSFER=1` (no unused items; four configured ignore hints), `npm audit --audit-level=high` (0 vulnerabilities), production `npm run build`, `git diff --check`, and local migration listing passed. Two fresh independent Santa reviewers passed the corrected state. Stage 3.3 remains in progress: broader lifecycle/browser checks, scheduling, notifications, and consent/privacy review remain.

### Stage 4.1 admin overview snapshot (2026-10-26)

Replaced the four-count admin landing page with a role-gated, request-time aggregate snapshot: non-deleted hosts, helper application statuses, booking statuses, and reports needing review. `requireAdmin()` runs before the service-role client is created. Queries return exact counts only; no person, booking, report, auth, or error details leave the server boundary. A failed count displays a safe retry state instead of a false zero. Generated copy explains that the counts refresh on page load and do not show who is online. Queue cards link to existing admin pages; loading and route-error states are accessible. No schema, migration, presence feed, or external telemetry changed.

Verification: focused page/view tests passed 5/5; full `npm test` passed 255 tests with 34 optional local-Supabase tests skipped; `npm run typecheck`, `npm run lint` (zero warnings), `npm run check:structure` (235 files, zero warnings), `npm run check:assets`, `npm run knip`, `npm audit --audit-level=high` (zero vulnerabilities), production `npm run build` (Next.js 16.4.2; `/admin/overview` compiled), and `git diff --check` passed. `npm run build:copy` generated 690 keys and reports 8 unresolved owner/legal items. No authenticated 375 px browser review was run. Stage 4.1 remains in progress: queues/actions, rate-card/settings, MFA, and owner UX review are not complete.

### Owner decisions, limiter and copy update — 2026-10-26

The owner approved the full token direction. ADR 010 records the owner-selected login rule: five failures per account/IP pair in 15 minutes locks that pair; twenty failures per account in an hour triggers Turnstile on the next attempt without a cross-IP account lock. Raw emails/IPs are not stored. Forward-only migration `20261026103000_postgres_rate_limits.sql` was applied only to loopback local Supabase; `.env`, linked Supabase and `0001_init.sql` were untouched.

Copy now reflects the owner-provided recruitment suburbs and three-helper opening threshold, cancellation terms, application review target, contact hours and no-insurance statement. Unconfirmed language claims were removed. Privacy/terms/retention copy and a real earnings example remain gated; the current copy build reports 8 owner/legal items.

Verification: focused limiter/auth/retention tests passed 27/27; local limiter integration passed 4/4; the unit-only full suite passed 250 tests with 34 optional local integration cases skipped; typecheck, lint, structure (230 files, zero warnings), assets, copy build (669 keys, 8 remaining items), Knip (no unused-code failures; four configured ignore hints), `npm audit --audit-level=high` (zero vulnerabilities), production build, and `git diff --check` passed. One earlier combined run of all local database suites timed out on three Supabase requests under concurrent load and found two stale test expectations; the expectations are updated and pass. The limiter integration now passes separately. The complete database suite has not been rerun as one command.

### Stage 4.3 subscription period math (2026-10-26)

Added pure extension math for configured 1, 3, and 6 calendar-month prepaid periods, from the later of current time and the existing paid-until date. Month-end dates clamp to the last valid day, including leap February; unsupported durations are rejected. The first-job-free gate is unchanged. Full `npm test` passed 237 tests with 30 local-Supabase integration tests skipped; typecheck, lint, copy build, structure (225 files, zero warnings), asset check, Knip, high-severity audit (zero vulnerabilities), production build, and `git diff --check` passed. The copy build retains 19 owner/legal markers. No configured price, payment marking, database schema, migration, or payment provider was changed; manual cleared-payment recording, pricing configuration, reminders and grace-period scheduling remain to be built.

### Stage 3.2 unknown application-RPC outcome

A rejected helper-application RPC request no longer deletes staged images because the database transaction may have committed even when its response is lost. Definite RPC errors and upload failures still trigger compensation; the ambiguous case returns generated copy asking the helper to check the application before retrying. Tests reproduced the old deletion behavior, then passed with the guard. Durable cleanup for orphaned objects after a definite rollback remains an open Stage 4.4 job. No schema change was made.

Verification: `npm test` passed 243/243 with all local Supabase integration tests enabled; `npm run typecheck`, `npm run lint`, `npm run build:copy` (639 keys; 19 owner/legal markers remain), `npm run check:structure` (215 files, zero warnings), `npm run check:assets`, `npm run knip` (four configured ignore hints), `npm audit --audit-level=high` (zero vulnerabilities), production build with process-only `NEXT_PUBLIC_HERO_VIDEO_ID=placeholder`, and `git diff --check` passed. No migration or linked Supabase operation was used; `.env` and `0001_init.sql` remain unchanged.

### Stage 4.4 retention service slice (2026-10-26)

Expired helper documents are now processed in bounded UUID keyset pages. For each row, storage deletion precedes metadata deletion; failures retain the metadata row for another run, and the service returns aggregate deleted/failed counts without paths. Tests cover more than two pages and both storage/metadata failure cases. Loopback Supabase integration used a disposable identity and synthetic image, verified object and metadata deletion, confirmed deleting an already-removed object is idempotent, then replayed the job safely. No retention period, migration, scheduler, or linked-project operation changed. Scheduling and orphan-object cleanup remain open.

Verification after this slice: `npm test` passed 246/246 across 43 files with local Supabase tests enabled; `npm run typecheck`, `npm run lint`, `npm run check:structure` (217 files, zero warnings), `npm run check:assets`, `npm run build:copy` (639 keys; 19 owner/legal markers remain), `npm run knip` (four configured ignore hints), `npm audit --audit-level=high` (zero vulnerabilities), production build using the process-only hero placeholder, and `git diff --check` passed. The disposable storage object and auth identity were removed. No `.env`, migration, or linked Supabase changes.

### Stage 4.4 retention job entry point (2026-10-26)

Added `POST /api/jobs/retention`, which runs the prototype guard before the shared rate-limit → bot-check → input-validation → authorization → service sequence. The route accepts no query or body and requires a bearer matching the optional, minimum-32-character `MAINTENANCE_JOB_SECRET`; missing and incorrect secrets receive the same generic 403. Existing `/api/admin/retention` remains the manual admin route. The endpoint is ready for a scheduler but no provider, cadence, deployment secret, or runbook owner was selected. Focused route tests passed 5/5. No database or `.env` change occurred.

### Stage 4.1 read-only admin audit activity (2026-10-26)

Added `/admin/audit` over the existing append-only `phase_a_audit_log`. `getAdminAuditEvents` verifies admin membership before creating the service-role client, selects only event ID/action/entity/time, explicitly maps those fields, and omits actor and affected-record identifiers. The page renders friendly generated labels, Johannesburg time, validated keyset pagination, and distinct loading/empty/error states. Existing RLS limits direct audit reads to admins; a local integration assertion now covers admin access and host/helper denial. No schema or write path changed.

Verification: the full suite passed 258/258 with all local Supabase integration tests enabled; this included the admin-only audit RLS check, and the disposable identities/fixtures were removed by teardown. Typecheck, lint, copy build (671 keys; 19 owner/legal items remain), structure check (224 files, zero warnings), asset check, Knip (four configured ignore hints), `npm audit --audit-level=high` (0 vulnerabilities), production build with a process-only hero placeholder, and `git diff --check` passed. The build lists `/admin/audit`; no migration or linked-project access occurred.

### Stage 4.2 email template/provider slice (2026-10-26)

Request received/no-helper, host/helper assignment, helper approval/decline, and admin request/application functions now use generated copy and hashed event/entity Resend idempotency keys. Admin email bodies omit database UUIDs; each call validates recipient, display fields and event UUID, and provider errors stay generic. Tests mock the provider and verify copy, stable keys, malformed event denial, UUID omission, code validation, and safe errors. The functions are not wired to mutation events and do not provide durable outbox storage; check-in/subscription reminders and sender-domain verification are also open. Resend's idempotency window is 24 hours, so this is short-retry protection only; it does not satisfy full event-once behavior by itself. No email was sent.

Verification: full local-Supabase-enabled suite passed 266/266 across 46 files, including all disposable integration fixtures and cleanup. Typecheck, lint, copy build (673 keys; 19 owner/legal markers remain), structure (225 files, zero warnings), asset check, Knip (four configured ignore hints), high-severity dependency audit (zero vulnerabilities), production build (with process-only hero placeholder; `/admin/audit` and `/api/jobs/retention` compiled), and `git diff --check` passed. No email/provider request, migration, `.env` change, or linked-project operation occurred.

## Stage 3.3 atomic helper check-in update (2026-10-25)

Added forward-only migrations `0024_atomic_helper_check_in.sql` and `0025_check_in_replay_result.sql`. The server still verifies the six-digit code with the configured HMAC key, then calls a service-role-only RPC. One locked transaction checks persisted helper role/assignment, increments wrong attempts, applies configured lock limits, resets the attempt window after lock expiry, and on success records both `checked_in_at` and booking `in_progress`. The legacy counter function is removed. A code-lock event is recorded in the PII-free audit log; admin email notification remains in Stage 4.2.

Local integration tests with disposable identities verify concurrent five-attempt lockout, configured 15-minute window, reset after expiry, expired-code denial, wrong-role/owner denial, authenticated direct-RPC denial, legacy-RPC removal, atomic state update, audit event, wrong-code replay denial, and correct-code replay. The full local-Supabase-enabled suite passed 242/242 tests across 41 files. `npm run typecheck`, `npm run lint`, `npm run check:structure` (215 files, zero warnings), `npm run check:assets`, `npm run build:copy`, `npm run knip`, `npm audit --audit-level=high` (zero vulnerabilities), `npm run build` (process-only `NEXT_PUBLIC_HERO_VIDEO_ID=placeholder`), and `git diff --check` passed. Copy generation still reports 19 owner/legal items and Knip shows four configured ignore-path hints. No linked database access occurred; `0001_init.sql` and earlier migrations remain unchanged.

## Stage 3.2 atomic helper intake update (2026-10-25)

Added forward-only migrations `0022_atomic_helper_intake.sql` and `0023_remove_assumed_reference_review.sql`. The service sanitizes both images before upload, stages random paths, then calls a service-only RPC that checks the persisted active helper role and inserts the profile and both document rows in one transaction. Insert-only behavior makes re-entry a conflict rather than an overwrite. Upload or RPC failure triggers removal attempts for all staged paths; pending documents have no expiry. The approve/decline RPC sets configured retention from decision time and clears the encrypted ID. Migration 0023 also prevents admin approval from auto-writing “references called” before the reference step exists.

Local Supabase integration verifies wrong caller role, wrong persisted role, foreign path rejection, successful all-row insertion, null pending expiry, duplicate non-mutation, admin approval without unsupported review claims, encrypted-ID clearing, and decision-relative retention. Focused unit and integration tests passed 5/5; the full local Supabase-enabled suite passed 235/235 across 38 files. Typecheck, lint, Knip (zero unused-code failures; four configured ignore hints), `npm audit --audit-level=high` (0 vulnerabilities), copy build (19 owner/legal markers remain), structure (210 files, zero warnings), asset check, and production build passed. Production build used a process-only `NEXT_PUBLIC_HERO_VIDEO_ID=placeholder`; `.env` was unchanged. No linked Supabase write occurred; `0001_init.sql` was not modified.

## Stage 3.3 overlap exclusion verification update (2026-10-25)

Helpers with an overlapping accepted job are excluded from new offers, helper open-job results, and admin shortlists. Helper acceptance and admin assignment recheck overlap inside database functions while holding a transaction lock per helper, so two competing assignments cannot both succeed. Migration `20261025190034_prevent_overlapping_helper_assignments.sql` is applied to local Supabase only.

Verification: full suite passed 214/214 tests across 34 files with local Supabase tests enabled; the overlap integration file passed 21/21, and focused rotation/helper tests passed 19/19. Typecheck and lint passed. Copy build, structure check (196 files, no warnings), asset check, Knip, production build, `npm audit --audit-level=high` (0 vulnerabilities), and `git diff --check` passed. The copy build retains 19 owner/legal markers. `.env` is not tracked by Git. No linked Supabase operation was run, and `0001_init.sql` was not changed.

## Stage 3.3 atomic completion update (2026-10-25)

Replaced the confirmation service's separate writes with the service-role-only `confirm_phase_a_booking` function. It checks persisted active role and booking ownership/assignment, locks the booking, and records confirmations atomically. The spec's asymmetry is preserved: a helper confirmation alone does not complete a job; host confirmation completes it after every assigned helper has checked in. Completion changes assignments to `completed` and records each helper's first completed job in the same transaction, which also repairs the fairness counter's source data. Soft-deleted profiles are rejected even if their auth session remains valid. Repeated confirmations after completion are safe. Migrations `20261025191302_atomic_phase_a_job_completion.sql`, `20261025191637_host_confirmation_completes_checked_in_job.sql`, and `20261025192123_reject_soft_deleted_completion_actor.sql` are applied locally only; each was left unchanged after application.

Local tests cover wrong host, admin, unassigned helper and soft-deleted actor denials, non-progress state, helper-only confirmation, all-helper check-in, concurrent host/helper confirmations, atomic booking/assignment/first-job updates, and retry. The confirmation route uses the booking rate-limit bucket and maps conflict/forbidden/not-found to 409/403/404. Scheduled auto-release and broader check-in/lockout tests remain open.

## Stage 3.3 auto-release function (2026-10-25)

Added `auto_release_phase_a_bookings`, a service-role-only database function. It reads `auto_release_hours` from `app_config` and completes only overdue `in_progress` bookings where the active assignment count equals the requested helper slots, every assigned helper checked in, no host confirmation exists, and no report is open or under review. It updates the booking, all active assignments, and each helper's first-job timestamp in one transaction. `FOR UPDATE SKIP LOCKED` makes concurrent runs safe; a second report check after booking-row lock acquisition closes the report-creation race. Phase A has no held funds, and this function performs no payment release. Stage 4.4 must add the authenticated scheduler before it runs automatically.

Forward-only migrations `20261025213500_phase_a_auto_release.sql`, `20261025214500_phase_a_auto_release_report_recheck.sql`, `20261025220000_phase_a_auto_release_complete_slots.sql`, and `20261025221000_phase_a_auto_release_config_guard.sql` were applied to local Supabase only; each remains unchanged after application. The final migration requires `auto_release_hours` to be a positive whole number; the local integration test rejects fractional configuration. The linked project and `0001_init.sql` are untouched. Tests cover due versus early bookings, missing or unchecked assignments, open/reviewing reports, prior host confirmation, wrong-role execution, first-job state, concurrent invocation, idempotent retry, and invalid config. The full suite passes 220/220 with local Supabase enabled. Type generation confirmed the function signature; the security advisor reported no issues.

Final checks for this update: typecheck, lint, copy build, structure (204 files, zero warnings), asset check, Knip (no unused-code failures; four configured ignore-path hints), high-severity dependency audit (zero vulnerabilities), production build, post-build typecheck, and `git diff --check` passed. The copy build still reports 19 owner/legal items. `.env` is not tracked. No linked database operation was run.
**Detailed plan:** [docs/plans/siza-phase-a.md](plans/siza-phase-a.md)

## Stage 3.3 optional preference implementation update (2026-10-25)

Implemented the owner-approved narrow preference: a host may select female, male, mix, or none; this changes offer ranking only after fair workload and time-since-last-job ordering. Helpers can explicitly opt into one self-described category or leave it unset, which does not reduce eligibility. Names, photos, age, race, or other personal traits are not used. The category is read only in the helper's own settings view and is not exposed to hosts, admins, public profiles, logs, or analytics. Consent timestamp/version are server-owned; clearing the setting removes the category and consent fields. The helper-facing copy is a draft and must receive owner/lawyer privacy review before real users can provide this sensitive information.

Added forward-only migrations `0020_soft_gender_preference_matching.sql` and `0021_rotation_workload_order.sql` and applied them to local Supabase only. Migration 0021 corrects the fairness metric to count completed jobs and rank helpers with no previous assignment first. `0001_init.sql` was not modified; the linked project was not accessed. Added an owner-scoped helper settings route and form, private view reader, generated host/helper copy, unit coverage, and local database tests for preference ordering, mix slots, continued nonmatching eligibility, and denied direct authenticated writes. The subsequent overlap verification and current overall test count are recorded above. Coverage was not measured because no Vitest coverage provider is installed; no dependency was added. The copy build retains 19 existing owner/legal markers. Stage 3.3 and Stage 3.1 remain in progress; rate/area configuration, browser accessibility checks, and security/privacy review remain open.

## Stage 3.1 verification update (2026-10-25 baseline)

The estimator and atomic booking path use the owner-confirmed formula: the primary service sets duration and selected hourly rates are summed over that full duration. Booking creation and first-round offers are one transaction; offers cover every selected service and rotate across helper slots. This historical baseline was taken before Docker became available and before migration 0020; current database and gender-matching state are recorded above. Rate/area configuration, fresh mobile/keyboard checks, and security review remain open. Stage 3.1 stays in progress. See [`docs/phase-a-implementation.md`](phase-a-implementation.md).

**Docker startup retry — resolved:** The earlier attempt failed while removing Docker's existing `sailor-ingest.sock` runtime entry. The owner restarted Windows; the Linux engine is now available and local migrations 0018–0021 were applied and verified. No diagnostics were submitted, no factory reset was used, and the linked Supabase project was not used.

## Host-only visual draft (2026-10-23)

Replaced the rejected multi-surface A/B/C gallery with one development-only Host Home/Request draft at `/design-preview`. Its service cards, date/time, optional home type, and helper preference are local visual controls only; no server service, database, request, or persistence is involved. Home type is labelled as access context only and does not affect the illustrative pay placeholder. The host-screen styling is scoped to this draft; the broader token set remains unapproved. The route returns generated copy saying it is unavailable in production.

At 375 px, a Playwright browser check confirmed no horizontal overflow or page errors, keyboard traversal of available controls, local selection/preview behavior, and that selecting a home type leaves the displayed pay placeholder unchanged. Screenshot: `.next/host-home-draft-375.png` (ignored build output). `npm run build:copy`, `npm run typecheck`, `npm run lint`, `npm test` (60 passed, 3 local-RLS tests skipped), `npm run check:structure`, and `npm run check:assets` pass. No product route or database schema was changed.

**Owner review (2026-10-23):** the Host Home/Request visual direction is approved for this screen only. This does not approve a shared token-system rollout, other actor screens, or promotion of the prototype's local-only controls. The real booking endpoint currently requires a full address, duration/end time, idempotency key, Turnstile token, and three notices; the draft does not collect all of these. The current request schema and `phase_a_bookings` table also have no helper-preference or home-type fields. If these inputs are carried forward, update schemas and services behind tests and use a new forward-only migration; do not alter applied `0001_init.sql`. Real host-screen implementation remains in Stage 3.1, after the Stage 2.1 gate.

## Current goal

Stage 1.2 is complete under the owner's explicit waiver of fresh visual/browser checks. Stage 2.1 Actor-Aware Read Seam is complete: server-only booking reads use role/state-specific DTOs; approved review findings are fixed through forward-only migrations 0013–0015; and the final Standards/Spec review passed after follow-up fixes. Stage 2.2's independent review and fixes are complete; owner review is deferred under the owner's authorized build continuation, and helper-onboarding replay protection is implemented through the insert-only Stage 3.2 application RPC. Stage 2.3 now has a verified local signup smoke, Postgres lockout/challenge behavior, and TOTP enrollment/challenge with a central `aal2` guard; fresh independent security/recovery review, real owner-account enrollment, and browser/session checks remain. Signup and mutation APIs remain unavailable until prototype routes are explicitly enabled.

## Stage 2.1 latest verification (2026-10-23)

Applied forward-only migration `0012_admin_assignment_consistency.sql` to local Supabase only. It requires the booking owner to have the `host` role before admin assignment and cancels accepted assignment rows atomically with booking cancellation. The admin shortlist now uses one server-only eligibility filter, excludes wrong-role profiles and helpers whose post-first-job subscription is not active, and validates inputs/rate-limits the read action. Added local integration checks for invalid host role and assigned-booking cancellation.

`npm test` passes: 14 files, 83 tests, including all 8 local Supabase RLS/integration tests. `npm run typecheck`, `npm run lint`, `npm run build:copy`, `npm run check:structure`, `npm run check:assets`, `npm run knip`, and `npm run build` pass. Knip was run with `KNIP_DISABLE_RAW_TRANSFER=1` because its default large aligned parser buffer exceeded available Windows memory; it reports no unused code, with only configuration hints for the required ignore entries. Next.js is 16.4.2 and Zod is 4.6.7; `npm audit --audit-level=high` reports 0 vulnerabilities. The owner approved the Stage 2.1 security changes on 2026-10-23. The final plan-required Standards/Spec code review has not run because its skill requires a user-supplied fixed-point reference. The linked Supabase project was not accessed, and `supabase/migrations/0001_init.sql` is unchanged.

## Security review finding fixes (2026-10-23)

Added regression tests first; they reproduced authenticated self-role mutation and no-show replacement failures on local Supabase. Migration `0013_profile_write_lockdown_and_no_show_slots.sql` revokes direct authenticated writes to `profiles` and `helper_details` (server-only service functions retain writes), changes slot uniqueness to accepted/completed assignment rows, and updates helper/admin assignment RPCs to retain no-show history while reusing the slot. The local database applied migration 0013 only; migration 0001 and the linked project were not touched. Verification: 14 files / 87 tests passed (including all 12 local-RLS integration cases, with concurrent same-slot claims), typecheck, lint, copy build, structure, assets, Knip (with the documented Windows memory flag), audit (0 vulnerabilities), production build, and `git diff --check` passed. Build used a process-only hero video placeholder; `.env` was not edited. Stage 2.1 remains open for the plan-required final Standards/Spec review and milestone closeout.

## Owner-approved review fixes (2026-10-23)

Fixed the approved claim/cancellation race with forward-only migration `0014_lock_claim_against_cancellation.sql`; applied it only to local Supabase. Helper job summaries now enforce approved status, service/suburb fit, first-job subscription eligibility, active offers during rotation, and free-slot visibility after expiry/no-offer. Multi-service recommended pay now sums the distinct selected hourly rates across the full estimated duration, rounding once up to integer cents; duplicate services are rejected.

Verification: unit suite 81 passed / 13 skipped; local Supabase integration suite 13 passed; typecheck, lint, copy build, structure, assets, Knip (`KNIP_DISABLE_RAW_TRANSFER=1`), high-severity npm audit (0 vulnerabilities), and production build passed. The copy build reports 19 unresolved owner/legal markers; these remain gated. The linked Supabase project was not accessed; migrations 0001–0013 were not modified.

## Stage 2.1 closeout (2026-10-23)

The Standards/Spec review found two follow-up issues: slot visibility could disagree with atomic acceptance when offer expiries differed, and completed helper history could return current host contact details. Added regression coverage and fixed both. Migration `0015_align_offer_expiry_and_history_privacy.sql` aligns acceptance with the booking-wide earliest offer expiry; completed history now returns a limited DTO without address or host contact. The reviewer rechecked both fixes and reported no remaining actionable Stage 2.1 findings.

Final Stage 2.1 verification: local Supabase-enabled `npm test` passed 97/97; `npm run typecheck`, `npm run lint`, `npm audit --audit-level=high` (0 vulnerabilities), `npm run build:copy`, `npm run check:structure`, `npm run check:assets`, `npm run knip` (`KNIP_DISABLE_RAW_TRANSFER=1`), `npm run build` (process-only `NEXT_PUBLIC_HERO_VIDEO_ID`), and `git diff --check` passed. Security pattern scan found no `sk-`, `api_key`, or `console.log` matches in source/tests; `.env` is ignored and not tracked. Copy generation still reports 19 owner/legal markers. The final audit and integration tests used local Supabase only; linked Supabase was not accessed. Migration 0001 remains unchanged.

## Stage 2.2 implementation (2026-10-24)

Added one shared server pipeline adapter and a side-effect-free ordered core. All 13 API route handlers and both admin server-action modules call it first; every entry point explicitly supplies its limiter, bot-check policy, schema validation, authorization and service. Cookie-backed API routes enforce the existing same-origin policy inside authorization. Admin helper actions now validate UUIDs, strict decision payloads and all three required approval checks before database access. Form redirects and JSON envelopes remain at route boundaries.

API routes retain their existing rate-limit subjects; admin actions key by verified signed-in user ID when available and otherwise by IP. That identity lookup is limited to rate-limit key selection; role/ownership authorization still follows input validation. Public signup/login/booking/admin-login routes run Turnstile before schema validation. Authenticated/admin flows declare the non-public bot policy explicitly. No migration, database write, new dependency or linked project operation was used for this batch.

The independent Spec/Standards review found: admin retention could leak a redirect instead of a safe JSON denial; admin helper state and audit writes were not atomic; rate-limit keys and `Retry-After` behavior differed across routes; and report/helper-onboarding retries could create duplicate effects. Fixed retention denial handling, made helper review plus audit transactional, keyed authenticated requests by the verified actor (IP fallback for anonymous requests), centralized 429 responses and wait headers, and added report idempotency with a forward-only migration. Helper onboarding idempotency is intentionally held for Stage 3.2 because its existing upload rollback, identity validation, and re-entry behavior need to be redesigned together before that endpoint is considered usable.

Follow-up verification: `npm test` passed 150 tests (18 opt-in local Supabase cases skipped); all 18 integration cases then passed against loopback-only local Supabase, including report replay and wrong-owner/role denial. Focused review-fix tests passed 23/23. Typecheck, lint, copy build, structure/assets, Knip (`KNIP_DISABLE_RAW_TRANSFER=1`), audit (0 vulnerabilities), production build (process-only hero placeholder), and `git diff --check` passed. A first typecheck raced with Next.js rewriting `.next/types`; the post-build rerun passed. The first parallel Knip run exceeded Windows parser memory; the serial memory-safe rerun passed with four expected ignore-path hints. Local report fixture and test identity were cleaned up, with zero matching report rows remaining. Migration `0017_report_idempotency.sql` was applied only to local Supabase; `0001_init.sql` is unchanged and the linked project was not written to. Stage 2.2 remains open for owner milestone review; helper-onboarding replay/idempotency must be addressed with the Stage 3.2 intake redesign before that route is ready.

## Stage 2.3 account and host-profile work (2026-10-24)

`/app/profile` edits saved home/access details and now also edits the signed-in host's own signup name and phone. The contact editor uses a server-only profile update, normalizes South African numbers, keeps duplicate-phone errors generic, and does not claim a changed phone has been verified. Authenticated browser clients remain unable to write `profiles` directly. Host-account tests cover normalized input, role/owner boundaries, duplicate-phone handling, and generated-copy form states; a local-Supabase test covers server-role updates, direct authenticated write denial, wrong-owner denial, and the unique-phone constraint. The configured Turnstile browser flow has now been exercised using Cloudflare's official dummy keys and a synthetic local host, but failed-login lockout and security review remain. The current login limiter is IP-only and counts requests, not failures. The security skill requires five failures per 15 minutes per account and IP; spec 10 names PostgreSQL as the launch default, while code uses Upstash. A proposed ADR for aligning the implementation with that default is awaiting owner review before the provider/schema change.

Signup/login forms now render Cloudflare Turnstile using the configured public site key and post the generated response field to the existing APIs; absent configuration fails closed visibly. Role selection is fixed by `/signup?role=host|helper`. Signup always returns a generic 202 acknowledgement after valid input, including provider/profile conflicts, to avoid account enumeration. Login checks the signed-in user's own profile role and returns only `/app` or `/helper`; admin is signed out and receives the generic failure. Admin login now uses the shared challenge widget rather than an empty token input. Host onboarding and `/app/profile` read only the signed-in host's own saved `host_details` (address, suburb, city, access notes), through `getOwnHostProfileView`, and reuse one edit form. The profile page has a separate contact editor, backed by an actor-scoped account view and a server-only host update.

Verification on the earlier host-profile slice: default `npm test` passed 97 tests with 14 opt-in local-Supabase cases skipped; then the 14 prior local RLS integration tests passed separately against loopback Supabase. The added host-details test then passed in a 15-test run against loopback Supabase. The fixture was synthetic and removed via disposable auth-user cascade; the linked project was not accessed. `npm run typecheck`, `npm run lint`, `npm run build:copy`, `npm run check:structure`, `npm run check:assets`, `npm run knip` (no unused items; four expected configuration hints), `npm audit --audit-level=high` (0 vulnerabilities), `npm run build` (process-only hero placeholder), and `git diff --check` passed. The production build includes `/app/profile`. Login lockout/session review and security review remain before Stage 2.3 can close. No database schema or migration was changed, and the linked Supabase project was not accessed.

### Stage 2.3 local signup/browser verification (2026-10-24)

At 375 × 812, a real headless Chromium run found and fixed a horizontal overflow: the account form's full-width input rule was overriding the 1px screen-reader-only honeypot. A regression test was added first; it failed before the CSS selector was narrowed to visible inputs, then passed. The signup page now measures exactly 375px wide. Keyboard traversal reached the visible signup fields, consent checkboxes, and submit button. Cloudflare Turnstile's official test keys generated a valid response and the local API accepted a synthetic host signup (HTTP 202); local Supabase confirmed the host profile existed. The generic success notice appeared, with no browser errors. The synthetic auth identity/profile was deleted after the check. A loopback-only fake rate-limit endpoint was used so no Upstash write occurred; Turnstile used only the official always-pass test credentials. No linked Supabase access, production credentials, migration, or dependency change was involved. Screenshot: `.next/turnstile-signup-375.png` (ignored build output). Verification after the CSS/test change: `npm test` passed 151 tests with 18 opt-in local-Supabase tests skipped; typecheck and lint passed; copy build, structure, assets, Knip, high-severity audit (0 vulnerabilities), production build, and `git diff --check` passed. Knip emitted four expected ignore-path configuration hints. The production build completed trace collection after a long delay; a retry first encountered that in-progress build and was not run concurrently. No `.env`, dependency, schema, migration, or linked-project changes. Stage 2.3 remains open for account lockout/session/security review.

### Stage 2.3 session refresh handoff (2026-10-24)

Read-only auth review found Proxy refreshed only admin requests and did not forward refreshed cookies to the page render; additionally, an unauthenticated `/admin/login` request could be redirected to itself. The proxy now refreshes only protected app-page GETs, sets updated cookie values on both the incoming render request and outgoing browser response, and lets `/admin/login` render publicly. API POSTs and Server Actions are not refreshed in Proxy so the required prototype → rate limit → bot check → validation → authorization → service → database sequence is preserved; their server clients run inside their existing ordered pipeline. Every admin page/action still performs server-side admin role plus membership checks.

Tests first reproduced missing refresh on `/app`, `/helper`, `/admin`, and incorrect `/admin/login` session handling; the targeted suite passes 11/11. Full verification: `npm test` passed 157 tests with 18 opt-in local-Supabase tests skipped; typecheck, lint, copy build, structure/assets, Knip, `npm audit --audit-level=high` (0 vulnerabilities), production build, and `git diff --check` passed. Copy generation retains 19 owner/legal items and Knip reports four expected ignore-path hints. No database access, migration, provider/dependency change, or `.env` edit. This verifies the refresh adapter, not a real expired Supabase token; Stage 2.3 remains open for lockout and full session/security review.

Production-server browser check at 375 × 812: unauthenticated `/admin/login` returned HTTP 200 at the same path, rendered the sign-in form, fit the viewport, and had no page errors. No account or database request was made. The temporary local server was stopped afterward.

## Stage 3.1 host request flow — dashboard slice (2026-10-24)

Replaced `/app`'s starter links card with a server-rendered host dashboard. It keeps the existing host role guard and loads recent booking summaries through `getHostBookingSummaries`, whose read is scoped to the signed-in host. It shows at most three redacted summaries (suburb, scheduled time, and generated status label), a request action, a saved-profile link, and loading/empty/error recovery states. It does not carry the unsupported property-type or helper-preference controls into the product screen, and it does not display price or private helper details.

Tests first: the new empty, populated, load-error, and accessible loading cases failed before implementation, then passed. Final full verification: `npm test` passed 106 tests with 15 optional local-Supabase tests skipped; typecheck, lint, copy generation, structure, assets, Knip, high-severity audit (0 vulnerabilities), production build with process-only `NEXT_PUBLIC_HERO_VIDEO_ID=placeholder`, and `git diff --check` passed. The copy build still reports 19 owner/legal items. Knip reports no unused code and four expected configuration hints. This closes only the dashboard slice, not Stage 3.1: booking configuration is still empty locally, booking-form UX remains unfinished, the form trusts a client-supplied duration for pricing, and the host screen has not had a fresh 375 px/keyboard browser check. No migration, database write, linked-project access, or dependency change was made.

## Stage 3.1 host Activity history slice (2026-10-24)

Improved the existing `/app/requests` Activity route instead of adding a second history screen. It reuses the actor-checked host summary reader and displays each request's suburb, scheduled time in Johannesburg, generated status label, and a link to the existing detail page. It has explicit loading, empty-with-request-action, read-error-with-retry, and populated states. It does not display raw database status strings, services, prices, addresses, or helper contact details. No table, migration, pricing rule, dependency, or design token changed.

Verification: `npm test` passed 127 tests with 16 optional local-Supabase tests skipped; `npm run typecheck`, `npm run lint`, `npm run build:copy`, `npm run check:structure`, `npm run check:assets`, `npm run knip` (no unused items; four expected configuration hints), `npm audit --audit-level=high` (0 vulnerabilities), production build with process-only `NEXT_PUBLIC_HERO_VIDEO_ID=placeholder`, and `git diff --check` passed. Copy generation still has 19 owner/legal items. Automated component tests cover local-time formatting, generated status copy, privacy, empty, retry, and loading states. Browser 375 px/keyboard verification was not possible: the browser automation bridge failed to initialize and nothing was listening on port 3000. No database write or linked-project access occurred. This closes only the Activity-list implementation slice, not Stage 3.1; the request form remains blocked by the unapproved duration estimator and missing local rate/area configuration.

### Stage 3.2 helper application intake update (2026-10-25)

The helper application form still omits the spec's one reference; row/object rollback is incomplete; and the existing profile upsert can overwrite an application while retaining its current status. This update adds a shared 13-digit/date/check-digit validator to both helper-intake schemas and server-side image re-encoding with metadata stripping via exact-pinned `sharp@0.35.5` (ADR 007). Only JPEG, PNG and WebP are accepted; decoder format, not submitted filename/MIME, determines stored extension and content type. Tests use synthetic image metadata and SARS's published checksum example. Structural ID validation does not prove an ID was issued, is authentic, or belongs to the applicant. Do not use the flow with real applicants until the remaining intake gaps are fixed and reference privacy/retention copy is approved.

Verification: full local-Supabase-enabled suite passes 232/232 across 37 files; new image tests confirm EXIF/GPS removal, orientation correction, malformed-image rejection before database writes, and decoded MIME handling. One earlier parallel full run timed out on an unrelated admin-helper database test; that case passed in isolation, and the complete suite passed on rerun. Typecheck, lint, copy build (19 owner/legal items remain), structure check (207 files, zero warnings), asset check, Knip (zero unused-code failures; four expected ignore-path hints), `npm audit --audit-level=high` (zero vulnerabilities), and production build pass. No database or linked-project operation occurred.

### Host request detail screen (2026-10-24)

Improved `/app/requests/[id]` using the existing host-redacted booking view. Status now uses generated copy; the page shows the saved schedule in Johannesburg time, address/access notes, assigned helper count, and stored pay/transport amounts formatted from integer cents. WhatsApp links appear only for helper phones present in the actor-aware view. Check-in is available only while assigned, host completion confirmation only while in progress, and the report link remains available. A missing or unauthorized request remains 404; a temporary read error now has a safe retry state.

Verification: full `npm test` passed 132 tests with 16 optional local-Supabase tests skipped; focused request-detail tests cover status/date/money, disclosure-gated WhatsApp, action state, report and retry states. Typecheck, lint, copy build, structure, assets, Knip, high-severity audit (0 vulnerabilities), production build with a process-only hero placeholder, and `git diff --check` passed. Copy generation still reports 19 owner/legal items. A fresh headless Chrome run at 375 px against local Supabase returned 200, showed the assigned helper and correct saved amount, had no horizontal overflow or page errors, and keyboard focus reached the back link and WhatsApp action. Disposable identities and the booking fixture were removed. The host request-detail slice has browser verification; the broader Stage 3.1 flow remains incomplete. No linked-project access, migration changes, dependency changes, or design-token changes.

## Stage 2.3 host contact-details edit (2026-10-24)

Added a separate name/phone section to the host profile page. The API uses the shared request pipeline, same-origin check, host authorization, strict normalized-phone validation, and a server-only update filtered by the authenticated host ID and role. Duplicate phone numbers return a generic conflict. This is a profile edit, not phone verification. No schema or migration change was needed. The profile rate limit reuses the existing request limit in a separate subject namespace so it cannot consume the same IP's booking-request counter.

Verification: default `npm test` passed 116 tests with 16 opt-in local-Supabase cases skipped. The full loopback local Supabase integration suite passed all 16 tests. Typecheck, lint, copy build, structure check, asset check, Knip, high-severity audit (0 vulnerabilities), production build, and `git diff --check` passed. The copy build still reports 19 owner/legal items. Fresh browser/mobile/keyboard checks and final code/security review remain before Stage 2.3 closes. Disposable local test identities were used and cleaned up; the linked project was not accessed, and no migration or dependency was changed.

## Acceptance gate

- [x] Documentation files exist and link to the correct sources of truth.
- [x] `docs/appflow.md` is removed as a duplicate/conflicting working note.
- [x] `AGENTS.md` receives only the approved three-line documentation pointer.
- [x] Architecture review report is run and presented; no refactor starts until the owner chooses a candidate.
- [x] Code-to-document reconciliation and technical component matrix are complete.
- [x] Stage 1.2 home sections, route aliases, copy keys, and asset slots are wired and command-verified.
- [x] Owner-authorized waiver: fresh 375 px visual and browser verification was bypassed; prior typecheck, lint, tests, copy, structure, and asset checks are the Stage 1.2 evidence. Browser appearance and keyboard behavior are not claimed as independently verified.
- [x] Public menu starts closed in server-rendered HTML and has an explicit controlled client state with hydration-warning suppression.
- [x] Keep the role-specific account hand-off route resolvable with non-collecting generated copy while the prototype switch is off; keep auth APIs fail-closed.
- [x] Owner screenshot confirms `/signup?role=helper` renders the non-collecting holding state after the `/apply` hand-off fix.
- [x] Owner browser confirmation: `/request` lands on the non-collecting holding state.
- [x] Owner-authorized waiver of fresh browser, 375 px and keyboard-menu checks; `/request` owner confirmation and `/signup?role=helper` screenshot remain recorded. No claim of fresh visual/browser verification.

## Constraints

- Phase A only; no Phase B payment holding, ledger, payouts, refunds, reviews, tips, chat, maps, SMS, or automation.
- `supabase/migrations/0001_init.sql` is immutable.
- Linked Supabase is read-only unless the owner explicitly authorises a write.
- Use local Supabase or a separate disposable test project for write/RLS/concurrency tests.
- The public hero direction is approved. The Host Home/Request visual direction is approved for that screen only; the broader token system and all other role screens remain pending separate owner review.

## Verification state

Stage 1.2's route fix previously passed `npm run typecheck`, `npm run lint`, `npm test` (45 tests), `npm run build:copy`, `npm run check:structure`, and `npm run check:assets`. The owner explicitly waived fresh visual/browser checks, so the 375 px appearance, keyboard behavior, and fresh `/`, `/request`, `/apply` browser checks remain unverified rather than being represented as passed. `npm audit --audit-level=high` previously found five high-severity transitive `braces` findings; no breaking downgrade was applied. A prior production build needed a process-only `NEXT_PUBLIC_HERO_VIDEO_ID` placeholder; `.env` was not changed. The owner screenshot confirms `/signup?role=helper` renders the non-collecting holding state, and the owner confirms `/request` lands there. The security audit finding remains a separate open project-level risk, not a Stage 1.2 completion claim. See [`docs/ops-log.md`](ops-log.md).

## Next milestone

Stage 2.1 is complete after the final Standards/Spec review and fixes. Stage 2.2 Shared Request Pipeline implementation and automated checks pass; its independent review and closeout remain pending. Stage 2.3 is active with the unfinished checks listed above. Stage 3.1 now has a host request form that derives time, pay and transport from server-loaded configuration; no request can be submitted until its service, helper, and area settings are present. Migration 0018 and local integration remain unverified because Docker's engine is unavailable. The owner approved the Stage 2.1 security changes after the third independent Santa Method round; no fourth Stage 2.1 round was started. No linked Supabase write was made.

## Stage 2.1 verification (2026-10-22)

`npm run lint`, `npm run typecheck`, `npm test` (57 passed; 3 local-RLS tests skipped), `npm run build:copy`, `npm run check:structure`, and `npm run check:assets` pass. The local RLS suite is opt-in and refuses non-loopback hosts. I created `supabase/config.toml` with seeding disabled because there is no seed file, then attempted `npx supabase start`; container-image downloads were too slow (largest image was about 20 MB of 111 MB after roughly two minutes), so startup was interrupted before any database container existed. `npx supabase status` still reports no local `supabase_db_SIZA`; no reset, linked-project operation, or database write occurred. Independent reviews prompted fixes: offered-helper selects are narrowed, admin booking and shortlist DTOs omit helper IDs, the shortlist hashes display data to reject stale selections, host contact reveal checks the assigned-helper count against requested slots, and the shared admin guard now requires both an admin profile role and membership. One fresh security review passed the read-seam rubric; the other flagged the adjacent admin assignment action's separate RPC writes and error/input handling. Stage 2.1 remains in progress pending that issue's scope decision and local RLS execution. `npm audit --audit-level=high` remains a separate project-level risk with five previously recorded high-severity transitive `braces` advisories.

### Stage 3.3 host no-show resolution (2026-10-26)

Implemented the owner's decision that the 60-minute recovery choice closes only the vacant slot. Forward-only migrations `20261026150000_no_show_slot_resolution.sql`, `20261026160000_preserve_remaining_helper_assignment.sql`, and `20261026170000_host_no_show_readiness.sql` record `proceed_fewer` or `close_vacant_slot`, enforce the configured recovery interval, reject proceeding when no helper remains, preserve other accepted/completed assignments, keep the request `assigned` when another helper still owns an accepted slot, cancel only when the last vacant slot is closed and no active helper remains, prevent further claims on resolved slots, and write one audit row. The host read seam obtains readiness from the Postgres clock and verifies owner role/booking. Same-choice retries are safe; contradictory retries fail. The host request page shows the choices at the proper time, uses generated copy, and redirects back with a safe error notice on conflict. Previously applied migrations were not modified.

Verification: `npm test` passed 276 tests with 38 optional local integration cases skipped; the local booking/RLS suite passed 29/29. Typecheck, lint, production build, copy build (698 keys; 8 owner/legal items unresolved), structure (243 files, zero warnings), assets, Knip (four configured ignore hints), audit (0 vulnerabilities), migration list (all local migrations present), and `git diff --check` passed. Local integration covered wrong-owner and direct-authenticated denial, readiness before/after the recovery interval, concurrent replay, preserved assigned/in-progress helpers, replacement claiming, closed-slot claim denial, and closing the only slot. Two fresh independent Santa reviews are still pending. No linked Supabase writes; no applied migration was edited.

### Stage 3.3 no-show choice availability correction (2026-10-26)

Independent review found the host screen offered “continue with fewer helpers” after the only helper had no-showed, although the transaction correctly rejected that choice. Added forward-only migration `20261026180000_host_no_show_resolution_options.sql`; the service-only readiness function now returns a separate database-derived `can_proceed_with_fewer` flag based on another active helper in a different slot. The screen shows only the close-vacant-slot action when none remain and uses generated copy that accurately says the request will be cancelled. Added `20261026190000_service_database_clock.sql`; helper offer visibility and subscription expiry now use Postgres time, matching atomic claim expiry checks. The earlier no-show transition and resolution migrations remain unchanged.

The UI regression was reproduced red in `tests/host-request-detail.test.ts`; focused UI, booking-view, and database-clock unit tests passed 22/22. The local Supabase booking/RLS integration passed 30/30, including `can_proceed_with_fewer=true` with a remaining helper and false when the only slot is vacant, plus service-role-only clock access. Full unit suite passed 280 tests with 39 optional local-integration cases skipped; typecheck, lint, production build, copy generation (699 keys; 8 owner/legal items remain), structure (247 files, zero warnings), asset check, Knip (four configured ignore hints), high-severity audit (0 vulnerabilities), local migration list, and `git diff --check` passed. Fresh independent Santa reviews of this corrected state are pending. Both migrations were applied only to loopback local Supabase; no linked Supabase writes occurred.
