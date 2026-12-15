# CMS-EMS — EMS QA Checklists

**Branch:** `feature/ems-qa`  
**Verified Base Commit:** `abcaf36`  
**Last Updated:** 2026-12-15  

---

## 1. Environment Setup Checklist
- [x] `node --version` verified (`v26.15.0`) and `npm --version` verified (`11.21.3`).
- [x] `npm ci` completed cleanly (`393` packages installed; no postinstall scripts bypassed/approved).
- [x] `.env.local` exists locally with required variable names (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`) — no values exposed.
- [x] `.dev.vars` exists locally with required variable names (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `AUTH_LOCKOUT_DURATION_MS=900000`, `APP_ORIGIN=http://localhost:8788`) — no values exposed.
- [x] `git check-ignore -v .env.local .dev.vars` confirms both environment files are ignored by `.gitignore`.

## 2. Git Verification Checklist
- [x] Active working branch confirmed as `feature/ems-qa`.
- [x] `origin/feature/core-integration` fetched and merged cleanly up to commit `abcaf36` (fast-forward, 0 conflicts).
- [x] No direct edits or pushes performed on `feature/core-integration` or `main`.
- [x] Production application source code and database schema left unmodified.
- [x] Only authorized QA documentation files staged and committed for final documentation submission (local regression tests & `.env.local`/`.dev.vars` kept uncommitted).

## 3. Frontend QA Checklist (Static Verified / Live Browser Pending)
- [x] EMS routes verified in `src/app/router.tsx` (`/employees`, `/employees/:employeeId`, `/employees/:employeeId/leaves`, `/leaves`, `/leave-approvals`, `/director/users`, `/my-time-logs`, `/time-logs`).
- [x] Sidebar navigation visibility verified across all 4 roles via `getNavItemsForRole` (`navigation.ts`).
- [x] Zod + React Hook Form validation schemas verified for user invite/edit/role, leave submit/review, and time-log timer actions.
- [x] Loading, empty, and error states inspected across all EMS pages.
- [ ] Live browser rendering and responsive layout verification across `375px`, `768px`, and `1280px` (`QA-UI-01` — **NOT EXECUTED**, pending BFF runtime).
- [ ] Keyboard navigation, modal focus trapping, and live form feedback checks in browser (**NOT EXECUTED**, pending BFF runtime).

## 4. Regression Testing Checklist
- [x] Baseline test suite executed: `npm test` — **PASS** (`24` files, `107` tests).
- [x] Expanded non-authenticated EMS regression tests authored (2 files, 9 tests) and verified with `npm test` — **PASS** (`26` files, `116` tests, `0` failures).
- [x] Linter executed: `npm run lint` — **PASS** (`0` errors, `7` pre-existing warnings).
- [x] Production build executed: `npm run build` — **PASS** (`tsc -b && vite build`, `2,699` modules).
- [ ] Re-run regression & build suite after developer fixes for `DEF-EMS-01` through `DEF-EMS-09` (**PENDING**).

## 5. BFF and Durable Object Runtime Checklist (**BLOCKED — IT Intervention Required**)
- [ ] IT resolves Windows Application Control policy blocking `workerd.exe`. *(Current blocker: `spawn UNKNOWN`)*
- [ ] Terminal 1 started and kept running: `npx wrangler dev --config workers/auth-session-do/wrangler.toml`.
- [ ] Terminal 2 started and kept running: `npm run dev:bff`.
- [ ] Application opened at `http://localhost:8788` and `APP_ORIGIN` verified to match `http://localhost:8788`.
- [ ] `AUTH_SESSION_STORE` confirmed **connected** (must NOT show `"local [not connected]"`).
- [ ] `AUTH_RATE_LIMIT` confirmed **connected** (must NOT show `"local [not connected]"`).
- [ ] Terminal 1 & Terminal 2 startup logs verified free of missing bindings and runtime errors.
- [ ] BFF-to-frontend connectivity verified (`/api/auth/session` and `/api/supabase/*`).

## 6. Authentication and Authorization Checklist (**BLOCKED — Pending Runtime & Test Accounts**)
- [ ] Authorized test accounts provisioned for **Director**, **System Manager**, **Department Lead**, and **Employee**.
- [ ] `/api/auth/login`, `/api/auth/session`, `/api/auth/logout`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/accept-invite` verified live.
- [ ] Rate-limit lockout verified (`5` failed login attempts -> HTTP `429` with `Retry-After`).
- [ ] CSRF origin validation (`403 CSRF_FORBIDDEN`) and path allowlist (`403 FORBIDDEN_PATH`) verified live.
- [ ] Director live workflow verified (`QA-AUTH-01`, `QA-AUTH-02`).
- [ ] System Manager role boundaries verified (`QA-AUTH-03`).
- [ ] Department Lead department-scoping and self-approval block verified (`QA-AUTH-04`).
- [ ] Employee self-service and restriction boundaries verified (`QA-AUTH-05`).

## 7. Database / RLS Checklist (**BLOCKED — Schema Unavailable & Auth Pending**)
- [ ] Confirm database schema / migrations availability (`001_initial_schema.sql` currently missing from workspace/history).
- [ ] Verify RLS read/write isolation on `users`, `leaves`, and `time_logs` across all 4 roles.
- [ ] Verify server-side RPC behavior and authorization for `update_user_profile`, `set_user_role`, `review_leave`, `stop_my_timer`, and `verify_time_log`.
- [ ] Verify `admin-invite-user` Edge Function end-to-end with live Director JWT (`201`, duplicate `409`, non-director `403`).
- [ ] Verify single active timer constraint and `leaves` date overlap enforcement in Postgres.

## 8. Final QA Sign-Off Checklist (**INCOMPLETE — DO NOT SIGN OFF YET**)
- [x] Non-authenticated static, build, lint, and unit/regression QA completed and documented.
- [x] Four final QA documentation files reviewed for secret/credential redaction and factual accuracy.
- [ ] IT resolution of `workerd.exe` Windows Application Control blocker confirmed.
- [ ] Two-terminal BFF & Durable Object connectivity verified and recorded.
- [ ] All 4-role authenticated, DB/RLS, and live browser UI tests executed (`PASS` or `FAIL` recorded).
- [ ] High-severity defects (`DEF-EMS-01` – `DEF-EMS-04`) triaged, fixed, and regression-verified.
- [ ] **Final EMS QA Sign-Off:** **PENDING / NOT COMPLETE**
