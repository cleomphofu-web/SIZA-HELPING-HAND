# SIZA operations log

This is the chronological log for risky or environment-affecting operations. It is separate from the product audit and does not replace test evidence.

## 2026-11-23 — Read-only database size and storage check

- Executed read-only queries against the linked Supabase project (`SIZA-HELPING-HAND`) via the Supabase CLI management API.
- Checked `pg_database_size(current_database())`: total database size is 14 MB (14,948,019 bytes).
- Checked `storage.buckets` and `storage.objects`: total storage usage is 570 kB (583,966 bytes) across 4 objects in the `helper-docs` bucket; `cleaner-docs` has 0 objects.
- No writes, schema changes, migrations, or data mutations occurred. No secrets or PII were logged.


## 2026-10-27 — Admin TOTP verification on loopback Supabase

- Enabled TOTP enrollment and verification in `supabase/config.toml` for the local development stack only. No linked Supabase setting, `.env`, database schema, or migration was changed.
- The integration test created a disposable local admin identity, enrolled a TOTP factor, generated a current code in-process, verified the challenge, and confirmed the session reached `aal2`. Teardown removed the identity and factor.
- The local Supabase stack needed `--ignore-health-check` after its analytics/meta health checks initially prevented normal startup; it then served the test successfully. CLI output included local development credentials and was not copied into repository files or this log.
- Full local-Supabase-enabled tests passed 372/372. Typecheck, lint, copy build, structure/assets checks, Knip, high-severity dependency audit, production build, and `git diff --check` passed. Independent security review remains pending; no real owner account or linked project was accessed.

## 2026-10-27 — Admin MFA review fixes on loopback Supabase

- Two independent security reviewers found that `requireActor()` did not verify active profile/admin membership for generic admin reads and that MFA code submissions shared the broad admin-action bucket. Regression tests reproduced both. `requireActor()` now denies deleted profiles and membership-less admins; MFA verification has a dedicated `mfa_verify` Postgres bucket configured for five submissions per 15 minutes. Cookie-route origin validation now rejects missing Origin headers.
- Applied forward-only migration `20261027010000_admin_mfa_rate_limit.sql` to loopback Supabase only. Targeted authorization, MFA action and rate-limit integration tests passed 20/20. A local SQL exercise verified an expired counter starts a fresh allowed window; the synthetic hash row was removed.
- Full local-Supabase-enabled `npm test` passes 379/379 across 62 files; typecheck, lint, copy, structure/assets, Knip, high-severity audit (0 vulnerabilities), production build, and diff check pass. Knip reports four configured ignore-path hints and the copy build retains eight owner/legal items. Fresh independent re-review, real owner-account enrollment, and browser/session checks remain.
- No linked project, applied migration, `.env`, external provider, or real owner account was accessed.

## 2026-10-27 — TOTP replay proof and local guard migration

- A local disposable-auth test confirmed Supabase Auth accepts the same TOTP code again on a fresh challenge during its time window. Added the private `admin_mfa_code_uses` table and service-only atomic reservation RPC in forward-only migration `20261027013000_admin_mfa_replay_guard.sql`, applied to loopback Supabase only.
- The server now HMACs the factor UUID and submitted code with the service-role key, reserves that digest before calling Supabase Auth, and fails closed if the digest was already used or the database is unavailable. The default 90-second replay window is configurable in `app_config`; raw codes are never persisted. Unit tests cover digest secrecy, fail-closed behavior, action ordering and replay denial; local integration verifies duplicate rejection and exactly one winner across 12 concurrent reservations. The test also records that direct Supabase Auth accepts replay, proving why the app guard is required.
- The factor and synthetic digest are local-only test data; test auth identity teardown deletes the identity. Digest rows expire within the configured window and are pruned on later reservations. No linked project, applied migration, `.env`, external provider, or real owner account was accessed. Fresh independent replay-guard reviews and full verification remain pending.

## 2026-10-27 — MFA action-origin and session-cookie hardening

- Fresh independent reviews found that Next Server Actions permit a missing Origin header by default and that `@supabase/ssr` defaults do not meet SIZA's HttpOnly/Secure/short-cookie requirements. MFA setup, verify and sign-out actions now require a same-origin Origin/Host pair before admin authorization. The server Supabase client and Next Proxy share HttpOnly, SameSite=Lax, production Secure and one-hour cookie settings.
- Added regression tests for missing/mismatched Server Action origins and cookie option values, including checks that both the server client and Proxy receive the production cookie settings. The targeted origin/cookie/MFA-action suite passes 27/27. A loopback integration test also confirms anon, authenticated and service-role clients cannot directly read/write the replay table and only service role can call the reservation RPC; the integration file passes 2/2. Full local-Supabase-enabled suite passes 388/388 across 65 files; typecheck, lint, copy, structure/assets, Knip, high-severity audit, production build, and diff check pass. Fresh independent review remains pending.
- No database, linked project, `.env`, provider, or real account changed during this hardening.

## 2026-10-25 — Soft preference migrations and local integration

- Applied only forward-only migrations `0020_soft_gender_preference_matching.sql` and `0021_rotation_workload_order.sql` to the local Supabase stack. Migration 0021 corrects the fair workload ordering; the already-applied `0001_init.sql` and migration 0020 were not edited.
- Created disposable local host/helper/admin test identities, synthetic bookings, and offers to verify role/owner behavior and soft ranking. The integration suite passed 20/20 and its teardown removed the disposable auth users and dependent rows. No linked Supabase command was used, no real identities were used, and no external service was contacted.
- Reviewed the route order: prototype switch, rate limit, bot check, input validation, authorization, server service, database. No environment file, prototype flag, or secret was changed or printed.

## 2026-10-18 — code-to-document reconciliation

- Audited `src/`, `supabase/`, `tools/`, route handlers, schema files, and active Markdown against the architecture, API inventory, Phase A plan, and build ledger.
- Corrected active-spec route and terminology drift: Services and How it works are home sections; worker-facing language is helper in the active spec.
- Corrected the skill-use record so it no longer points to the deleted `docs/appflow.md` note.
- Added `docs/BUILD_TODO.md` and `docs/technical-component-matrix.md`.
- Legacy applied migration terminology, archived documents, and skill examples remain unchanged by design.

## 2026-10-18 — documentation planning

- No migrations, linked-project writes, deploys, destructive commands, or real-data tests were run in this documentation pass.
- The linked Supabase project remains read-only unless the owner explicitly authorises a write.
- Architecture review is planned as a read-only scan; no refactor is authorised until the owner chooses a candidate.

## 2026-10-18 — architecture review

- Read-only report created at `C:\Users\CC BRAKPAN\AppData\Local\Packages\sandbox.{d359a878-6bf9-4059-b673-47856ec12379}\AC\Temp\architecture-review-20261018.html`.
- Top recommendation: actor-aware read modules as the prerequisite to host-page work.
- No source refactor, migration, linked-project write, or data mutation was performed.

## 2026-10-19 — public-menu hydration fix and local preview checks

- Confirmed `.next/dev/lock` pointed to a missing reported PID (`19660`); no Node processes or listeners were present on ports 3000–3002. Removed only that generated lock file.
- Added a controlled, initially closed public menu and SSR regression test. `npm run typecheck`, `npm run lint`, `npm run build:copy`, and `npm test` passed (41 tests).
- Tried the local preview on the default and alternate ports. No reachable listener was available. `npm run build` also stopped with `EPERM` while creating `.next/server/app/api/host`; no build output was treated as passing.
- No database, linked Supabase, remote service, or real user data was touched. Browser hand-off and keyboard checks remain pending.

## 2026-10-19 — incomplete Next dev output diagnosis

- The owner reported `GET / 500` with `ENOENT` for `.next/dev/server/pages/_document.js`.
- A host-side Next server was not visible to the agent-side process/listener checks. The Next CLI later reported an existing dev PID for this worktree, while process inspection could not access that PID. Do not remove generated output while the host-side process is running.
- Removing `.next/dev` did not restore the request handoff; the root page loads from the restored preview, but `/request` still stalls during rendering. A clean restart must be performed from the terminal that owns the host-side server before retrying `/request` and `/apply`.
- Stage 1.2 remains in progress. No source or database cleanup was performed as part of this incident follow-up.

## 2026-10-19 — public account hand-off gate

- The owner reported that `/request` and `/apply` redirected to role-specific `/signup` URLs that returned 404.
- The signup and login page files were present, but the prototype proxy gate also classified those read-only page routes as disabled. Account pages now remain resolvable and show only the existing generated holding copy when the switch is off; API mutations remain fail-closed.
- Added proxy and rendered-page regression tests. `typecheck`, `lint`, 45 tests, copy build, structure and asset checks passed. Production build passed with a process-only placeholder for the required hero video ID; no `.env` value was changed. `npm audit --audit-level=high` still reports five high transitive findings; no dependency downgrade was applied.
- The browser automation policy blocks localhost, so the owner must confirm the updated browser result before Stage 1.2 is closed. No database, remote service, auth submission, or linked-project write occurred.
- The owner then shared a screenshot of `/signup?role=helper` displaying the non-collecting holding notice with no runtime error. This confirms the helper destination view; the host hand-off and audit gate remain open.

## 2026-10-22 — Stage 1.2 browser-check waiver and Stage 2.1 start

- The owner explicitly waived fresh visual/browser verification for Stage 1.2 and authorized completion based on prior automated checks and owner confirmations. The waiver does not claim that 375 px appearance, keyboard interaction, or fresh route loads were independently verified.
- Stage 1.2 is recorded complete; the separate `npm audit --audit-level=high` finding of five high-severity transitive `braces` advisories remains an open project-level risk.
- Started Stage 2.1 by moving selected host/helper/admin booking page reads behind a server-only read seam and adding explicit actor-scoped DTOs plus unit and local-only RLS test coverage. No linked Supabase writes were made; local RLS tests remain gated and have not yet been run.
- The first independent dual security review found that admin DTOs included helper identifiers and offered-helper reads fetched unnecessary private columns before redaction. Those issues were removed: admin DTOs/selects no longer include helper IDs or contacts, offered-helper queries select only booking ID, suburb, status, pay, and transport, and helper assignment reads fetch only the actor's assignment plus host contact after authorization. Re-review is pending.
- `npx supabase status` reported no local `supabase_db_SIZA` container. RLS tests remain opt-in and unexecuted; no local or linked database writes occurred during this session.
- A follow-up independent review found the admin shortlist also returned helper UUIDs to the client for assignment controls. The shortlist now returns display-only candidates with numeric indices and a content-version digest; the server rechecks admin authorization, reloads the current shortlist, verifies the digest, and resolves selected indices to helper IDs only on the server. Added tests for ID redaction, stale versions, duplicate, excessive, and out-of-range selections.
- A further independent review found host contact could be revealed if status said `assigned` before all requested slots were represented, and shortlist freshness did not include display-field changes. The host view now additionally requires the accepted/completed assignment count to meet `helpersNeeded`; the shortlist digest includes the full ordered display rows. Added partial-assignment and stale-display-data tests.
- The fresh two-reviewer security pass produced one PASS and one FAIL. The FAIL concerns the adjacent admin assignment mutation: it performs multiple separate slot-claim RPCs (so a later failure can leave earlier slots committed) and has unchecked input/error paths. This is not part of the read DTO seam; no transactional migration or broader mutation rewrite was started. Stage 2.1 remains active for owner review of this boundary.
- Local RLS execution is currently unavailable: `supabase/config.toml` is absent and `npx supabase status` reports no local `supabase_db_SIZA` container. The integration scaffold stays disabled by default; the linked Supabase project remains untouched.
- Added the missing local-only `supabase/config.toml` (project ID `SIZA`, seed loading disabled because no seed file exists) and tried `npx supabase start`. Docker image pulls made minimal progress over roughly two minutes, so the attempt was interrupted before containers or a database came up. A follow-up `npx supabase status` still finds no local DB container. No `db reset`, migration write, or linked-project operation was run.

## 2026-10-23 — admin multi-helper assignment hardening

- Replaced individually committed admin slot claims with one forward-only `0007_admin_assignment_atomicity.sql` transaction. The function checks the service-role boundary plus the acting admin's role and membership, locks the booking, rechecks helper eligibility and remaining slots, inserts all assignments, updates booking status, and writes its audit event atomically.
- Added strict server-action input validation, an admin-action rate-limit bucket, generic result errors, service-layer shortlist re-resolution, and local Supabase integration cases for non-admin denial, rollback after a later ineligible helper, and successful all-or-nothing assignment.
- Focused unit tests passed (11); five local integration tests were skipped because `RUN_LOCAL_SUPABASE_RLS_TESTS` was not enabled and no local database container exists. Typecheck passed. Lint had one unused-import warning, which was removed; clean lint rerun and independent security reviews are pending.
- The linked Supabase project was not accessed. Migration `0001_init.sql` was not modified. No database migration has been applied locally or remotely.

## 2026-10-23 — local admin-assignment consistency follow-up

- Applied forward-only migration `0012_admin_assignment_consistency.sql` to the local Supabase database. It adds a host-role check for booking ownership and makes cancellation update accepted assignments and the booking/audit rows in one transaction. `0001_init.sql` and migrations `0002`–`0011` were not edited; no linked project was accessed.
- Shared the server-only shortlist loader between the admin page read and assignment action. It validates the booking host role, helper profile role, approval and first-job subscription eligibility. The action now rate-limits and validates the booking ID before admin authorization.
- Local verification: `npm test` passed (14 files, 83 tests; all 8 local RLS/integration cases ran), `npm run typecheck`, `npm run lint`, `npm run build:copy`, `npm run check:structure`, and `npm run check:assets` passed. The structure check excludes generated `supabase/.temp` Postgres catalog output because it includes legacy database metadata, not active source.
- `npm run build` compiled and generated routes but Next.js 16.4.0 halted final completion with a security-fatal advisory. `npm audit --audit-level=high` reports 6 vulnerabilities (5 high, 1 critical), with the Next.js advisory affecting 16.4.0 and a suggested fixed version of 16.4.2. No upgrade or audit fix was applied.
- `npm run knip` did not complete: Knip's Oxc parser failed allocating an ArrayBuffer on this machine. This is an environment/memory limitation; unused-code status is not certified by this run.
- One earlier structure check reported six old-term hits from generated ignored catalog JSON. Excluding only `supabase/.temp` restored the check; no generated catalog files were edited or deleted.
- The third and final allowed independent security-review round had raised two admin invariants: booking host role must be checked, and cancelling an assigned booking must cancel its accepted assignments. Both are now implemented and covered by local integration tests. Because the Santa Method review-round cap is reached, the milestone remains open for the owner's security review rather than another reviewer round.

## 2026-10-23 — security dependency and final verification update

- Verified the owner-provided Next.js update: installed version is 16.4.2. A fresh audit then revealed a separate high Zod memory-exhaustion advisory for 4.1.12 (fixed in 4.6.6+); upgraded the existing direct dependency to exact 4.6.7 (published 11 days earlier) and pinned `server-only@0.0.1` as a direct dependency because three server-boundary modules import it. This is a security/architecture clarification; no new application feature was introduced.
- `npm audit --audit-level=high` now reports 0 vulnerabilities. The local Supabase suite plus unit tests passed: 14 files, 83 tests. Typecheck, lint, copy build, structure, assets, Knip, and production build passed. Knip used `KNIP_DISABLE_RAW_TRANSFER=1` to avoid an Oxc buffer allocation larger than available physical memory; it reported no unused exports/files/dependencies, only four hints corresponding to required ignore paths.
- Production build completed on Next.js 16.4.2; its route list was generated. `.env` was not edited; the hero ID was supplied only to the build process.
- The owner approved the Stage 2.1 security changes. Final code-review skill execution remains pending the owner-supplied fixed-point reference required by that skill. The linked Supabase project remains untouched and `0001_init.sql` remains unchanged.

## 2026-10-23 — approved security review findings

- After the owner approved the two review findings, added `0013_profile_write_lockdown_and_no_show_slots.sql` and applied it only to the local Supabase stack. Authenticated users now have read-only access to their `profiles` and `helper_details`; app writes continue through server-only service-role paths. Assignment uniqueness now applies to accepted/completed slots, allowing replacement after no-show/cancellation without deleting the historical row. Both helper-claim and admin-assignment database functions use the revised slot behavior; helper claiming also checks the profile role.
- Added local RLS integration tests for role/status write denial, helper/admin reuse of a no-show slot, and concurrent claims. The tests were run red before migration and green after: the old schema allowed a host's role update and rejected replacement claims on the permanent unique constraint; after migration all 12 integration tests pass, including exactly-one-winner same-slot concurrency.
- Full verification: `npm test` (14 files, 87 tests, including local RLS), `npm run typecheck`, `npm run lint`, `npm run build:copy`, `npm run check:structure`, `npm run check:assets`, `npm run knip` (`KNIP_DISABLE_RAW_TRANSFER=1`), `npm audit --audit-level=high` (0 vulnerabilities), `npm run build` (process-only `NEXT_PUBLIC_HERO_VIDEO_ID`), and `git diff --check` passed. No `.env` changes, linked database access, or modification to `0001_init.sql` occurred.
- `santa-method` was consulted; no new independent review round was started because the prior three-round cap had been reached and the owner approved the findings directly. Stage 2.1 remains open for final Standards/Spec review and acceptance.

## 2026-10-23 — owner-approved review fixes

- Added migration `0014_lock_claim_against_cancellation.sql` to lock/recheck booking status before a helper claim. Applied migration 0014 only to local Supabase; no reset or linked-project access occurred. Added a concurrent claim/cancellation integration assertion; the local suite passed all 13 cases.
- Updated helper open-job reads to enforce service, suburb, approval, subscription and assignment eligibility, and rotation-window visibility. Added pure unit coverage for active targeted offers, expired/no-offer visibility, occupied slots, and prior assignment exclusion.
- Owner chose multi-service pricing: sum distinct service hourly rates for the full estimated duration, rounding upward once to integer cents. Added duplicate-service validation and arithmetic tests.
- Verification: `npm test` (81 passed, 13 local tests skipped by default), local Supabase integration (13 passed), `npm run typecheck`, `npm run lint`, `npm run build:copy`, `npm run check:structure`, `npm run check:assets`, `npm run knip` (`KNIP_DISABLE_RAW_TRANSFER=1`), `npm audit --audit-level=high` (0 vulnerabilities), and `npm run build` passed. Copy generation retains 19 owner/legal markers. Build used a process-only `NEXT_PUBLIC_HERO_VIDEO_ID`; `.env` was unchanged. Applied migrations 0001–0013 remain unchanged and the linked project remains untouched.

## 2026-10-23 — Stage 2.1 review closeout

- Final review follow-up found a mismatch between slot visibility and claim eligibility with staggered offer expiries, and private contact details in a completed helper-history read. Added tests, then fixed both. Migration `0015_align_offer_expiry_and_history_privacy.sql` aligns the SQL claim gate with the booking-wide earliest expiry. Applied it only to local Supabase; no reset or linked-project access occurred.
- Re-review confirmed both findings fixed with no remaining actionable Stage 2.1 findings. Local Supabase-enabled `npm test` passed 97/97; typecheck, lint, copy build, structure, assets, Knip (Windows memory flag), audit (0 vulnerabilities), production build, and diff check passed. The first parallel typecheck attempt raced with Next.js rewriting generated `.next/types`; it was rerun after build completion and passed.
- Santa Method was not restarted because its previously recorded three-round cap had been reached. Security review remained read-only and no external service was contacted. `0001_init.sql` is unchanged; linked Supabase remains untouched.

## 2026-10-24 — Stage 2.2 shared request pipeline

- Added `src/server/policies/request-pipeline.ts` and its pure ordered core. Migrated all 13 API route handlers and the two admin server-action modules through the shared prototype → rate limit → bot check → validation → authorization → service sequence. Added strict admin-helper action schemas and tests for ordering, denials, thrown provider/parser errors, and entrypoint adoption.
- Verification: `npm test` passed 91 tests; 14 local-Supabase integration tests were skipped because this run did not enable the local database flag. Focused pipeline tests passed 5/5. Typecheck, lint, copy build, structure, assets, Knip and `npm audit --audit-level=high` passed (0 vulnerabilities). Knip reported no unused code and four configuration hints for the intentionally ignored documentation/tool folders. The first production build failed because the process lacked `NEXT_PUBLIC_HERO_VIDEO_ID`; rerun with a process-only `placeholder` value completed successfully. `git diff --check` passed. No local or linked database writes, migrations, external service calls, secrets, or dependency changes occurred.
- The previously recorded Santa Method three-round cap from Stage 2.1 was respected; no further Santa review round has been started. Stage 2.2 remains open for final review and closeout verification.

## 2026-10-24 — Stage 2.3 account entry and host profile

- Replaced the empty Turnstile form token with Cloudflare's response-field widget for public signup/login and admin login. Public account forms are unavailable when the public site key is missing; verification remains server-side and fail-closed. Signup response handling is generic to reduce account enumeration; login destinations use the authenticated user's own role, with admin rejected from public login.
- Added an authenticated host-only `host_details` read constrained to the actor's own user ID and added `/app/profile` with reusable saved onboarding values. Read redaction and wrong-owner/wrong-role cases are unit tested.
- Ran the unit suite (97 passed; 14 optional local Supabase cases skipped), then ran the 14 RLS integration tests against the loopback-only local Supabase stack. Confirmed `.env` points to a remote hostname and did not use its credentials. Typecheck, lint, copy generation, structure/assets checks, Knip (no unused items; four configuration hints), audit (0 vulnerabilities), production build, and diff check passed. No credentials were printed, `.env` was not edited, no migrations were applied, and the linked Supabase project was not accessed.
- Remaining risk/gate: the configured Turnstile hostname/site-secret pairing was not exercised end-to-end; login abuse controls/session handling and the full auth path need local/disposable integration plus security review before the flow is considered ready for use.
- Added direct route tests for account-conflict-independent signup responses, host/helper destinations, admin rejection, and identical invalid-credential/missing-role errors (5 cases). Recorded the failed-login lockout provider mismatch and the narrower scope of host profile editing in `docs/phase-a-implementation.md`; no lockout storage architecture or profile mutation behavior was guessed.

## 2026-10-24 — Stage 3.1 host dashboard slice

- Added an actor-guarded `/app` dashboard backed by the existing host-owned, redacted booking-summary reader. It displays only suburb, scheduled time, and generated status copy; unsupported property/helper preferences and price inputs were not added.
- Unit tests cover loading, empty, populated, and error states (4 added tests); the full suite passed 106 tests with 15 local-Supabase cases skipped. Typecheck, lint, copy build, structure, assets, Knip (no unused items), high-severity audit (0 vulnerabilities), production build with process-only hero placeholder, and `git diff --check` passed. The 19 documented copy/legal owner items remain. Fresh 375 px/keyboard browser verification was not run. No database/migration or remote service operation occurred.

## 2026-10-24 — Stage 2.3 host-details RLS test

- Added a synthetic local-only `host_details` row to the existing disposable identity fixture and verified reads by its owner host and admin member; denied rows for another host, helper, admin-profile-only identity, and anonymous client. The integration test enforces loopback endpoint validation and used the local Supabase status values only in process memory. All 15 local RLS tests passed. No schema/migration or linked-project operation occurred; auth-user cascade removes the synthetic row and disposable identities.
### 2026-10-24 — Host contact-details edit

- Added a host-only profile editor for the host's own first name, last name and phone. The API follows the shared request pipeline and writes only through the server service; authenticated browser writes to `profiles` remain denied.
- Checks: 116 regular tests passed; all 16 local Supabase integration tests passed after confirming the authenticated direct-write boundary; typecheck, lint, copy build, structure, asset, Knip, high-severity audit (0 vulnerabilities), production build, and diff checks passed.
- Scope: synthetic local-only test identities were cleaned up; linked Supabase was not accessed. No migration or dependency change. Browser/mobile review, audit/build and independent security/code review remain open.

### 2026-10-24 — Host Activity history list

- Improved `/app/requests` with owner-scoped request summaries, Johannesburg-local date/time, generated status labels, links to existing detail views, and distinct loading, empty, error/retry, and populated states.
- Checks: 127 unit/architecture tests passed (16 opt-in local Supabase tests skipped); typecheck, lint, copy, structure, assets, Knip (no unused items), high-severity audit (0 vulnerabilities), production build, and diff checks passed.
- Browser 375 px/keyboard verification could not run: the CUA browser bridge failed to initialize and port 3000 had no listener. No migration, database write, linked-project access, or dependency change.

### 2026-10-24 — Host request detail screen

- Replaced raw status strings with generated labels, added Johannesburg-local schedule and integer-cent pay/transport formatting, and kept WhatsApp contact behind the actor-aware assigned-helper view. Check-in and completion actions now appear only in their relevant states; completed jobs no longer offer a duplicate confirmation. Temporary read failures get a retry state while missing/unauthorized IDs remain 404.
- Checks: 132 tests passed (16 opt-in local database tests skipped); typecheck, lint, copy, structure, assets, Knip (no unused code), audit (0 vulnerabilities), production build, and diff checks passed.
- No database access, migration, linked-project, dependency, or token changes. The browser visual/keyboard check was later completed as recorded below.

### 2026-10-24 — Host request-detail browser check

- Ran headless Chrome at 375 × 812 against the local Next.js server with local Supabase only. A disposable host, helper, assigned booking, and accepted assignment verified the authenticated route: HTTP 200, assigned helper and saved amount visible, one WhatsApp action, no horizontal overflow, and no browser page errors. Keyboard focus reached the requests link and WhatsApp action.
- Screenshot captured at `.next/host-request-detail-375.png` (ignored build output). The fixture booking, assignment, profiles, and auth identities were deleted afterward. A first fixture attempt was rejected by the local phone constraint and its auth identities were cleaned up; the corrected numeric fixture passed. No linked Supabase access or repository code change was made for the browser run.

### 2026-10-24 — Helper application intake gap audit

- Read the existing helper application against the spec and security/privacy rules. Found missing one-reference capture, an ID schema that checks length but not the required South African ID structure, no server EXIF removal/re-encoding, incomplete metadata rollback after upload failure, and an upsert that can overwrite an existing profile without protecting approval status.
- No application code, schema, migration, dependency, copy, database, or linked-project change was made. These findings block Stage 3.2 completion and real-applicant use until addressed; reference consent/retention copy remains owner/lawyer-gated.

### 2026-10-24 — Stage 2.2 review fixes and local report idempotency

- Independent Spec/Standards review exposed an admin retention redirect escaping the JSON pipeline, non-atomic helper-review audit writes, inconsistent authenticated rate-limit keys/`Retry-After`, and missing report replay protection. Fixed the route/action boundaries, centralized rate-limit responses, and added `create_phase_a_report` plus a unique reporter/idempotency index in forward-only migration `0017_report_idempotency.sql`.
- Applied only migrations pending through 0017 to the local Supabase database; no linked Supabase command was used. `supabase/migrations/0001_init.sql` remains unchanged. Local integration tests created disposable identities and report data; the report fixture and related test identity were removed, and a local query confirmed zero matching fixture reports.
- Verification: focused tests passed 23/23; full unit suite passed 150 with 18 optional local tests skipped; loopback-only local RLS/integration suite passed 18/18; typecheck, lint, copy build, structure/assets, Knip with its Windows-safe memory setting, high-severity audit (0 vulnerabilities), production build, and diff check passed. Typecheck was rerun after build to avoid a generated `.next/types` race.
- Helper-onboarding idempotency is deliberately deferred to Stage 3.2 alongside the already recorded ID validation, image re-encoding/EXIF removal, rollback, and safe re-entry gaps; do not treat that intake endpoint as ready for real use.

### 2026-10-24 — Stage 2.3 local signup browser smoke

- Used headless Chromium at 375 × 812, local Next.js and loopback-only Supabase. Official Cloudflare Turnstile test credentials passed; a synthetic host signup returned the generic HTTP 202 response and created the expected local host profile. The disposable identity was deleted afterward. The rate-limit URL was a loopback-only stub, so no Upstash write occurred. No linked Supabase access or real credential use.
- The browser check found 44px horizontal overflow from the full-width form selector overriding the clipped honeypot. Added a regression test (red before the fix) and limited the selector to visible inputs. Afterward page/body width measured exactly 375px; keyboard focus traversed all visible controls; no browser errors. Screenshot: `.next/turnstile-signup-375.png` (ignored output).
- Verification after the CSS/test patch: `npm test` passed 151 tests with 18 opt-in local-Supabase cases skipped; typecheck, lint, copy build, structure/assets, Knip (four expected ignore-path hints), high-severity audit (0 vulnerabilities), production build, and diff check passed. The first production-build retry encountered the build already running; after it finished, a clean build completed successfully. Login failure lockout and independent security review remain open; no auth provider or schema changes were made.

### 2026-10-24 — Stage 2.3 session refresh handoff

- Audited `src/proxy.ts` against the current Supabase SSR/Next.js Proxy guidance. Found missing refreshed-cookie propagation to server renders, no refresh path for host/helper app pages, and a redirect-to-self for unauthenticated `/admin/login`.
- Fixed page-GET session refresh by updating both request cookies and response cookies. API and action POST requests bypass this Proxy refresh so session work does not precede request rate limiting; their existing cookie-aware server client remains within the request/action pipeline. Server-side role/ownership checks are unchanged.
- Regression tests were red before implementation; targeted proxy tests pass 11/11. Full verification passed: 157 tests (18 optional Supabase tests skipped), typecheck, lint, copy, structure/assets, Knip, high-severity audit (0 vulnerabilities), production build, and diff check. A production-server browser check at 375 × 812 confirmed anonymous `/admin/login` returns 200 at the same path, renders one form, has no horizontal overflow or page errors, and makes no database request. The synthetic refreshed-cookie adapter is tested; no real expired session was rotated. No database, linked-project, migration, provider, dependency, or `.env` change.

- 2026-10-25 — Applied `20261025190034_prevent_overlapping_helper_assignments.sql` to local Supabase only. The migration excludes helpers with overlapping accepted bookings from offers and uses per-helper transaction locks to prevent concurrent helper/admin assignment conflicts. Ran the local integration suite with disposable fixtures; 21 integration cases passed as part of the 214-test full suite. No linked-project operation occurred; `0001_init.sql` is unchanged.
- 2026-10-25 — Applied completion migrations `20261025191302_atomic_phase_a_job_completion.sql` and `20261025191637_host_confirmation_completes_checked_in_job.sql` to local Supabase only. Tests used disposable identities and bookings and removed them in teardown. The 23-case local integration suite passes; advisors reported no security issues. Linked Supabase was not used; `0001_init.sql` and applied migrations were not edited after application.
- 2026-10-25 — Applied `20261025192123_reject_soft_deleted_completion_actor.sql` to local Supabase only after a regression demonstrated a soft-deleted helper could still confirm with a valid session. The revised 23-case integration suite passes, including restoration/cleanup of the disposable soft-delete fixture. No linked database operation occurred.
- 2026-10-25 — Applied `20261025213500_phase_a_auto_release.sql`, `20261025214500_phase_a_auto_release_report_recheck.sql`, `20261025220000_phase_a_auto_release_complete_slots.sql`, and `20261025221000_phase_a_auto_release_config_guard.sql` to local Supabase only. The config guard was first tested red; the disposable local config was restored to 24 before applying the migration. The final local integration suite passed all 24 database cases as part of 220/220 tests; it also confirmed fractional `auto_release_hours` is rejected. Security advisors found no issues. Tests used disposable identities and bookings with teardown. No linked database operation occurred; `0001_init.sql` and all applied migrations remain unchanged.
- 2026-10-25 — Applied forward-only `0022_atomic_helper_intake.sql` to loopback Supabase using `--include-all` because newer timestamped migrations were already recorded locally. Integration tests created and removed disposable helper/admin identities; no private document objects or real applicant data were used. Verified service-role and persisted-role checks, invalid/foreign paths, atomic profile/doc insert, duplicate non-mutation, approval-time expiry and encrypted-ID clearing. Full local Supabase-enabled suite passed 235/235 tests; typecheck, lint, copy build, structure/assets, Knip, audit, and build passed. Build used only a process-scoped placeholder hero-video ID. The linked Supabase project and `.env` were not modified; `0001_init.sql` and every earlier migration remain unchanged.
- 2026-10-25 — Applied forward-only `0023_remove_assumed_reference_review.sql` to loopback Supabase only after a red local integration assertion showed the admin approval function wrote “references called” despite no reference screen/data. The replacement retains atomic review, audit, ID erasure and retention behavior but makes no such unsupported claim. The full local Supabase-enabled suite passed 235/235 tests afterward. Linked Supabase was not accessed; migrations 0001–0022 and `.env` remain unchanged.
- 2026-10-25 — Applied forward-only migrations `0024_atomic_helper_check_in.sql` and `0025_check_in_replay_result.sql` to local Supabase only. Disposable identities covered authorization, lockout, expiry, concurrency, audit, and replay checks and were removed by test teardown. The full local-Supabase-enabled suite passed 242/242 tests; typecheck, lint, structure/assets, copy build, Knip, high-severity audit, production build (process-only hero placeholder), and `git diff --check` passed. Copy retains 19 owner/legal markers; Knip reports four configured ignore-path hints. No linked database operation or `.env` edit occurred; `0001_init.sql` and earlier migrations remain unchanged.
- 2026-10-26 — Fixed helper intake's uncertain-RPC cleanup behavior after a red unit test showed that a transport rejection caused staged images to be deleted even though the database may have committed. The regression test uses synthetic images and a mocked transport failure only; no real object storage or linked database was accessed. The production build and full local Supabase-enabled suite passed (243/243). Durable cleanup for orphan objects after definite transaction rollback remains open.
- 2026-10-26 — Ran the retention job integration test on loopback Supabase with a disposable helper identity and one generated JPEG. The test first required the expired-document queue to be empty, then verified object deletion, metadata deletion and safe replay; teardown also removes its fixture. Unit tests prove bounded pagination and that failed Storage/Postgres steps keep retry metadata. No retention configuration, schedule, linked project or real applicant data was changed.
- 2026-10-26 — Added `POST /api/jobs/retention` as a schedule-ready, fail-closed bearer-authenticated entry point for the existing retention service. It uses the shared prototype/rate-limit/request pipeline, rejects bodies and query parameters, and returns generic authorization failures. No scheduler provider or schedule was configured, and no database, linked project, or `.env` file was changed.
- 2026-10-26 — Built the read-only `/admin/audit` view over existing audit events. The full local-Supabase suite passed 258/258, including admin-allowed and host/helper-denied audit reads; disposable test identities and fixtures were cleaned up. No schema, linked-project, or production data changes occurred.
- 2026-10-26 — Reworked current email helper functions to use generated copy and stable Resend idempotency keys; removed database UUIDs from admin email content and removed unsupported/free-text decline content. Provider calls are mocked in tests only; no real messages were sent, and sender-domain status was not checked.
- 2026-10-26 — Expanded the email template slice to request/no-helper, host/helper assignment, approval/decline and admin notification functions. Full local-Supabase-enabled suite passed 266/266; all email tests mock Resend and sent no message. Typecheck, lint, copy/structure/assets, Knip, audit and production build passed. No schema, environment-secret, sender-domain, linked-project or migration change occurred.
- 2026-10-26 — Applied forward-only `20261026103000_postgres_rate_limits.sql` to loopback local Supabase only after owner approval of the Postgres login limiter. Local integration passed 4/4. After updating two stale login/pipeline expectations, the unit-only full suite passed 250 tests with 34 local integration cases skipped; typecheck, lint, copy, structure/assets, Knip, high-severity audit, production build and diff check passed. The full database suite was not rerun as one command after parallel-load timeouts. No linked Supabase write, `.env` change, or `0001_init.sql` modification occurred.
- 2026-10-26 — Applied forward-only `20261026140000_atomic_helper_no_show.sql`, `20261026143000_configure_rotation_lookback.sql`, and owner-approved `20261026150000_no_show_slot_resolution.sql` to loopback local Supabase only. Migration `20261026150000` records the host's 60-minute choice to proceed with fewer helpers or close only a vacant slot; remaining assignments stay active, and closing the last vacant slot without any remaining helper cancels the request. Local booking RLS/integration passed 28/28 with disposable identities and booking fixtures cleaned by teardown. No linked Supabase command was used; `0001_init.sql` and all applied migrations remain unchanged.
- 2026-10-26 — Applied forward-only migrations `20261026180000_host_no_show_resolution_options.sql` and `20261026190000_service_database_clock.sql` to loopback local Supabase only. The host readiness read now distinguishes “close vacant slot” from “continue with fewer,” so the latter is offered only when another helper remains assigned. Helper offer/subscription expiry reads use the database clock used by the claim transaction. Local booking/RLS integration passed 30/30 with disposable fixtures cleaned by teardown; no linked Supabase write or applied-migration edit occurred.
- 2026-10-26 — Applied forward-only `20261026220000_make_helper_details_server_only.sql` to loopback local Supabase only. A red local RLS test confirmed an authenticated admin could read the matching category; the migration revokes all authenticated/anon privileges on `helper_details`, retaining service-role access for server-only views and services. No linked Supabase write occurred.
- 2026-10-26 — Applied forward-only `20261026230000_force_gender_matching_gate_closed.sql` and `20261026235900_prevent_reoffering_resolved_no_show_slot.sql` to loopback Supabase only. The first was tested against a pre-existing `true` setting and forced it back to `false`; the second makes offer insertion lock the booking and reject any slot with resolved no-show history. A local disposable helper reproduced the old reoffer behavior before the guard and was deleted afterward. The full local-Supabase-enabled suite passed 348/348. Typecheck, lint, copy generation, structure/assets, Knip with `KNIP_DISABLE_RAW_TRANSFER=1`, high-severity audit, production build and diff check passed; two fresh independent reviewers passed. Linked Supabase was not written; `0001_init.sql` and all previously applied migrations remain unchanged.
