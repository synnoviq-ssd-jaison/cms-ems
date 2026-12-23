# CMS-EMS — EMS QA Test Matrix

**Branch:** `fix/ems-final-completion`
**Latest Commit:** `f99fbad` *(with local Priorities 1–5 updates)*
**Last Updated:** 2026-12-16

> **Status Definitions:**
> - **PASS** — Executed and verified against expected behavior (Distinguishing mocked unit vs. live runtime).
> - **FAIL** — Executed and failed.
> - **BLOCKED** — Cannot execute due to an external blocker (Chrome `DevToolsActivePort`, CMS Client/Lead-to-Project issues, pending test credentials, or unavailable DB schema/approvals).
> - **NOT EXECUTED** — Not yet attempted.

---

## 1. Completed Baseline & Non-Authenticated Test Cases

| Test Case ID | Module & Functionality | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| QA-BASE-01 | Project Dependencies (`npm ci`) | Clean install of locked project dependencies | Exits `0` cleanly | Exited `0`; `393` packages | **PASS** |
| QA-BASE-02 | Full Automated Suite (`npm test`) | Run all Vitest suites across EMS, CRM, Finance, Auth, BFF | All test files pass with `0` failures | **31 test files, 153 tests passed** (`0` failures; mocked Supabase/BFF) | **PASS** *(Unit/Mocked)* |
| QA-BASE-03 | Static Linter (`npm run lint`) | Run `oxlint` across repository | `0` lint errors; no new warnings | **0 errors, 7 pre-existing warnings** | **PASS** |
| QA-BASE-04 | TypeScript & Bundle (`npm run build`) | Run `tsc -b && vite build` | `0` TS errors; production bundle emitted | Exited `0` | **PASS** |
| QA-UNIT-01 | Users, Partial Edits & Docs (`users.test.ts`, `ems-users-capacity-qa.test.ts`) | Validate Zod schemas, `executeEmployeeEdit` partial failures, mutation reset, API doc field names, `TopNavbar` titles | All guards, partial-failure handling, and doc/UI checks pass | `16` tests passed across both files | **PASS** *(Unit/Mocked)* |
| QA-UNIT-02 | Directory, Capacity & Workweek (`employee-directory.test.ts`, `employee-profile.test.ts`, `employee-capacity.test.ts`, `ems-users-capacity-qa.test.ts`, `use-employee-capacity-access.test.ts`) | Validate Mon–Sat working days (Sunday excluded), capacity calculations, `eligibleForNewTasks`, single-query Directory/Profile, and access gating | Capacity math, Sunday exclusion, and `'Restricted'` gating pass | `23` tests passed across all 5 files | **PASS** *(Unit/Mocked)* |
| QA-UNIT-03 | Leaves, Approvals & `DEF-EMS-02` (`leaves.test.ts`, `leave-history-approvals.test.ts`, `ems-leaves-timelogs-qa.test.ts`) | Validate overlap, `review_leave` non-persistence disclaimer, single-query `LeaveApprovalsPage`, and role scoping | All schema, disclaimer, and RBAC scope checks pass | `18` tests passed across all 3 files | **PASS** *(Unit/Mocked)* |
| QA-UNIT-04 | Tasks & Time Logs (`tasks.test.ts`, `time-logs.test.ts`, `time-logs-edge.test.ts`, `ems-leaves-timelogs-qa.test.ts`) | Validate `createTaskSchema`/`updateTaskSchema`, My Tasks blocked/done note & proof guards, self-verify block, label resolution, and timer helpers | Task management & time-log helper rules pass | `18` tests passed across these files | **PASS** *(Unit/Mocked)* |
| QA-UNIT-05 | Dashboard, Reports & Commercial (`dashboard.test.ts`, `dashboard-commercial.test.ts`, `reports.test.ts`, `commercial-submissions.test.ts`, `commercial-submissions-route-access.test.ts`, `navigation.test.ts`) | Validate Option A route guards, `Pending Commercial` loading/error/retry states, non-director directory report lookup, CSV labels, and commercial schemas | Route isolation, error handling, report calculations & schema checks pass | `45` tests passed across all 6 files | **PASS** *(Unit/Mocked)* |

---

## 2. Live Runtime, Durable Object, Authenticated, DB & Browser Test Cases

| Test Case ID | Module & Functionality | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| **QA-BFF-01** | Wrangler Runtime & DO Worker (`127.0.0.1:8787`) | Start `wrangler dev --config workers/auth-session-do/wrangler.toml` | `workerd` runs cleanly; `AuthSessionStore` and `AuthRateLimiter` bind locally | `workerd 2026-12-08` confirmed working; DO worker running at `127.0.0.1:8787` | **PASS** *(Local Runtime)* |
| **QA-BFF-02** | Pages BFF Startup (`127.0.0.1:8788`) | Start `npm run dev:bff` and verify live app availability | App loads at `http://127.0.0.1:8788` cleanly | Pages BFF running on `127.0.0.1:8788`; Director login & dashboard verified live | **PASS** *(Live)* |
| **QA-AUTH-01** | Live Director Login, Dashboard & Commercial Redirect | Sign in as Director; verify Dashboard, `/director/commercial-submissions` (`director_submissions()`), and `/my-commercial-submissions` redirect | Login succeeds; `/director/commercial-submissions` loads via RPC; `/my-commercial-submissions` redirects without 403 | Confirmed PASS in live testing (`Login`, `Director Dashboard`, `/director/commercial-submissions`, `/my-commercial-submissions` redirect) | **PASS** *(Live)* |
| **QA-AUTH-02** | Live Directory, Capacity & User Management (`/employees`, `/employees/:id`, `/director/users`) | Verify employee table, search/filters, Inspect drawer, Employee Profile windows (`Today`/`Week`/`Month`), and Director user edits | Data loads via `/api/supabase/rest/v1/users`; filters, Sunday exclusion, and capacity display accurately with zero console/network errors | Automated browser QA blocked on Chrome `DevToolsActivePort` missing | **BLOCKED** |
| **QA-AUTH-03** | Live System Manager — Commercial & Dashboard | Sign in as System Manager; inspect `Pending Commercial` card and `/my-commercial-submissions` | Either loads authorized submissions cleanly or surfaces clear error + retry while awaiting backend `commercial_submissions` RLS fix | Prior live test showed `Pending Commercial` error; live re-test & backend RLS approval pending | **BLOCKED** *(Pending Backend Approval)* |
| **QA-AUTH-04** | Live Leave Requests, Approvals & Rejections (`/leaves`, `/leave-approvals`, `/employees/:id/leaves`) | Create synthetic leave, approve, and reject across Employee, Dept Lead, System Manager, and Director | Overlap checks, approve/reject (`review_leave`), and `DEF-EMS-02` non-persistence disclaimer work cleanly | Not yet executed in live Chrome browser (`DevToolsActivePort` blocker) | **BLOCKED** |
| **QA-AUTH-05** | Live Project → Task → Timer → Time Log E2E | Create/select CMS Project → Create/Reassign/Update Task → Start Timer → Stop Timer → Verify Time Log (with self-verify guard) | Full workflow succeeds end-to-end across leads and employees | Blocked by CMS Client Creation and Lead-to-Project Conversion issues | **BLOCKED** *(CMS Dependency)* |
| **QA-DB-01** | Database Schema, Triggers, RPCs & RLS Policies | Verify Postgres RLS across `users`, `leaves`, `time_logs`, `commercial_submissions` (`system_manager`), and `review_leave` | Unauthorized queries/mutations rejected cleanly; `001_initial_schema.sql` audited | `001_initial_schema.sql` unavailable locally; multi-role RLS tests incomplete | **BLOCKED** |
| **QA-UI-01** | Live Browser DOM & Console/Network Inspection | Inspect Console, Network (4xx/5xx), responsive breakpoints (`375px`, `768px`, `1280px`) | Zero uncaught console errors or unexpected HTTP failures | Blocked on Chrome remote debugging (`DevToolsActivePort`) | **BLOCKED** |
