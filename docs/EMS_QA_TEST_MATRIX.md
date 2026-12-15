# CMS-EMS — EMS QA Test Matrix

**Branch:** `feature/ems-qa`  
**Verified Base Commit:** `abcaf36`  
**Last Updated:** 2026-12-15  

> **Status Definitions:**
> - **PASS** — Executed and verified against expected behavior.
> - **FAIL** — Executed and failed.
> - **BLOCKED** — Cannot execute due to an external blocker (`workerd.exe` Windows Application Control policy, missing test credentials, or unavailable DB schema).
> - **NOT EXECUTED** — Not yet attempted (e.g., live browser DOM tests pending runtime environment).

---

## 1. Completed Baseline & Non-Authenticated Test Cases

| Test Case ID | Module & Functionality | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| QA-BASE-01 | Project Dependencies (`npm ci`) | Clean install of locked project dependencies | Exits `0` with all dependencies installed | Exited `0`; added `393` packages cleanly | **PASS** |
| QA-BASE-02 | Full Automated Suite (`npm test`) | Run all baseline + new non-auth Vitest suites | All test files pass with `0` failures | **26 test files, 116 tests passed** (`0` failures) | **PASS** |
| QA-BASE-03 | Static Linter (`npm run lint`) | Run `oxlint` across repository | `0` lint errors; no new warnings | **0 errors, 7 pre-existing warnings** across `194` files | **PASS** |
| QA-BASE-04 | TypeScript & Bundle (`npm run build`) | Run `tsc -b && vite build` | `0` TS errors; production bundle emitted | Exited `0`; `2,699` modules bundled into `dist/` | **PASS** |
| QA-UNIT-01 | EMS Users & User Management (`users.test.ts`, `ems-users-capacity-qa.test.ts`) | Validate Zod schemas, Director-only guards, `admin-invite-user` error parsing, `update_user_profile` / `set_user_role` RPC payloads, `resendEmployeeInvite` rate limits | All guards, schemas, and RPC/Edge calls match expected behavior | All `11` tests across both files passed (mocked Supabase) | **PASS** |
| QA-UNIT-02 | EMS Directory & Capacity (`employee-directory.test.ts`, `employee-profile.test.ts`, `employee-capacity.test.ts`, `ems-users-capacity-qa.test.ts`) | Validate directory filtering, summary metrics, leave-day deduplication/clipping, `on_leave` / `at_capacity` / `inactive` status, leave-visibility permissions, and role navigation | Capacity math, filters, and visibility rules pass | Passed; **confirmed defect** in `eligibleForNewTasks` (`DEF-EMS-01`) and `getKolkataDateBounds('week')` (`DEF-EMS-03`) logged | **PASS (With Logged Defects)** |
| QA-UNIT-03 | EMS Leaves, Approvals & History (`leaves.test.ts`, `leave-history-approvals.test.ts`, `ems-leaves-timelogs-qa.test.ts`) | Validate leave schemas, overlap check, `review_leave` RPC, archive soft-delete, dept-lead scope, self-approval block, blank-dept/deleted-leave guards | All schema, service error, and RBAC scope checks pass | All `16` tests across the three files passed (mocked Supabase) | **PASS** |
| QA-UNIT-04 | EMS Time Logs (`time-logs.test.ts`, `time-logs-edge.test.ts`, `ems-leaves-timelogs-qa.test.ts`) | Validate timer schemas, duplicate-timer prevention, `stop_my_timer` / `verify_time_log` RPC calls, `formatElapsedTime`, Kolkata working hour summaries | Timer lifecycle logic and hour aggregations pass | All `9` tests covering time-logs passed (mocked Supabase) | **PASS** |
| QA-UNIT-05 | BFF Auth & Edge Validation (`bff-auth.test.ts`, `admin-invite-user.test.ts`, `navigation.test.ts`) | Verify static BFF auth helpers, Edge Function payload validation, and navigation role filtering | All helper/validation tests pass | `10` tests passed (`3` + `3` + `4`) | **PASS** |

---

## 2. Pending BFF Runtime, Durable Object, Authenticated, DB & Browser Test Cases

| Test Case ID | Module & Functionality | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| **QA-BFF-01** | BFF Two-Terminal Startup (Worker) | In Terminal 1, run `npx wrangler dev --config workers/auth-session-do/wrangler.toml` and keep running | `cms-ems-auth-do` starts cleanly, binds `AuthSessionStore` and `AuthRateLimiter`, and registers in local Dev Registry | Failed on startup with `spawn UNKNOWN` due to Windows Application Control blocking `workerd.exe` | **BLOCKED** |
| **QA-BFF-02** | BFF Two-Terminal Startup (Pages) | With Terminal 1 running, start `npm run dev:bff` in Terminal 2 and open `http://localhost:8788` | Frontend builds and `wrangler pages dev --port 8788` serves the app at `http://localhost:8788` with zero errors | Not executed; blocked by `workerd.exe` restriction | **BLOCKED** |
| **QA-BFF-03** | Durable Object Connectivity (`AUTH_SESSION_STORE`) | Inspect Terminal 2 binding status and logs with both terminals running | `AUTH_SESSION_STORE` reports **connected** and does **not** show `"local [not connected]"` | Not verified; blocked by `workerd.exe` restriction | **BLOCKED** |
| **QA-BFF-04** | Durable Object Connectivity (`AUTH_RATE_LIMIT`) | Inspect Terminal 2 binding status and logs with both terminals running | `AUTH_RATE_LIMIT` reports **connected** and does **not** show `"local [not connected]"` | Not verified; blocked by `workerd.exe` restriction | **BLOCKED** |
| **QA-BFF-05** | BFF Startup Logs & Frontend Connectivity | Check both terminals' startup logs for missing bindings/errors; verify `APP_ORIGIN` and initial `GET /api/auth/session` from browser | No missing env bindings or runtime errors; `APP_ORIGIN` matches `http://localhost:8788`; unauthenticated `/api/auth/session` returns HTTP `401` JSON | Not executed; blocked by `workerd.exe` restriction | **BLOCKED** |
| **QA-BFF-06** | BFF Auth Endpoints & Rate Limiting | Submit 5 invalid logins (`POST /api/auth/login`), valid login, session reload (`GET /api/auth/session`), and logout (`POST /api/auth/logout`) | Attempts 1–4 return `401`; attempt 5 returns `429` (`RATE_LIMITED`); valid login sets `HttpOnly` cookie `cms_ems_sid`; logout revokes DO session and clears cookie | Not executed; blocked on BFF runtime and test credentials | **BLOCKED** |
| **QA-BFF-07** | BFF Supabase Proxy & CSRF Protection | Call `/api/supabase/rest/v1/users` and `/api/supabase/functions/v1/admin-invite-user` with valid session cookie; test mismatched `Origin` and disallowed path `/api/supabase/auth/v1/admin/users` | Valid calls proxy with server access token; mismatched `Origin` returns `403` (`CSRF_FORBIDDEN`); disallowed path returns `403` (`FORBIDDEN_PATH`) | Not executed; blocked on BFF runtime and test credentials | **BLOCKED** |
| **QA-AUTH-01** | Live Director — User Management (`/director/users`) | Sign in as **Director**; test filters, `InviteEmployeeModal`, `EditEmployeeModal`, role change, active toggle, and Resend Invite | Directory loads; invite hits `admin-invite-user` (`201`); `update_user_profile` & `set_user_role` persist changes; resend invite enforces 60s cooldown | Not executed; blocked on BFF runtime and Director test account | **BLOCKED** |
| **QA-AUTH-02** | Live Director — Directory, Leaves, Approvals & Time Logs | Sign in as **Director**; test `/employees`, `/employees/:id` (`Today`/`Week`/`Month`), `/employees/:id/leaves`, `/leaves`, `/leave-approvals`, and `/time-logs` | All EMS routes accessible; live capacity, leave lists, `review_leave`, and `verify_time_log` RPCs succeed | Not executed; blocked on BFF runtime and Director test account | **BLOCKED** |
| **QA-AUTH-03** | Live System Manager — Cross-Department Scope | Sign in as **System Manager**; attempt `/director/users` and operate `/leave-approvals` & `/time-logs` across departments | `/director/users` blocked by `RoleGuard`; `/leave-approvals` & `/time-logs` allow cross-department review (excluding self-approval) | Not executed; blocked on BFF runtime and System Manager test account | **BLOCKED** |
| **QA-AUTH-04** | Live Department Lead — Department Scope | Sign in as **Department Lead**; test `/leave-approvals` filtering, own-dept vs cross-dept `/employees/:id/leaves`, and own pending leave | Queue limited to own department; self-approval disabled; cross-dept leave history shows restricted view | Not executed; blocked on BFF runtime and Dept Lead test account | **BLOCKED** |
| **QA-AUTH-05** | Live Employee — Self-Service & Restrictions | Sign in as **Employee**; attempt restricted routes, submit/overlap/archive leave on `/leaves`, view colleague profile `/employees/:id`, start/stop timer on `/my-tasks` & `/my-time-logs` | Restricted routes blocked; leave create/overlap/archive work; colleague leave history restricted; active timer ticks and `stop_my_timer` logs hours | Not executed; blocked on BFF runtime and Employee test account | **BLOCKED** |
| **QA-DB-01** | Database Schema, Triggers, RPCs & RLS Policies | Verify Postgres RLS isolation on `users`, `leaves`, `time_logs`, active-timer uniqueness, and server-side RPC guards (`review_leave`, `update_user_profile`, `set_user_role`, `stop_my_timer`, `verify_time_log`) | Unauthorized cross-user reads/mutations rejected by Postgres RLS/RPCs; `001_initial_schema.sql` constraints verified | Not executed; `001_initial_schema.sql` unavailable and live auth blocked | **BLOCKED** |
| **QA-UI-01** | Live Browser DOM & Responsive Breakpoints | Render EMS pages in browser at `375px`, `768px`, and `1280px`; test drawers, modals, keyboard Escape, discard-draft confirmation, and console errors | Zero horizontal overflow, clipped dialogs, or console/React errors across breakpoints | Not attempted (`jsdom`/`@testing-library/react` not installed; live browser blocked on BFF) | **NOT EXECUTED** |
