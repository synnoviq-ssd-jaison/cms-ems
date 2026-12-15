# CMS-EMS — EMS QA Progress Report

**Date:** 2026-12-15  
**Module:** Employee Management System (EMS)  
**Working Branch:** `feature/ems-qa`  
**Verified Integration Commit:** `abcaf36` (`origin/feature/core-integration`)  
**Overall QA Status:** **IN PROGRESS — NOT COMPLETE** *(Static, build, lint, and non-authenticated regression QA complete; BFF runtime, Durable Object connectivity, and live 4-role authenticated testing remain BLOCKED / NOT EXECUTED)*

---

## 1. Overall QA Progress

EMS QA work on `feature/ems-qa` has completed **Phases 1–4** (repository synchronization, environment configuration verification, baseline validation, comprehensive static code review, non-authenticated regression test expansion, and structured QA documentation).

**Phase 5** (two-terminal Durable Object + Cloudflare Pages BFF runtime startup, live Supabase RPC/RLS verification, browser UI checks, and 4-role authenticated end-to-end testing) is **BLOCKED** pending IT resolution of a Windows Application Control policy restriction on `workerd.exe` and provisioning of authorized test accounts.

| QA Phase | Scope | Status |
|---|---|---|
| Phase 1 — Repository & Environment Preparation | Sync `feature/ems-qa` with `origin/feature/core-integration` (`abcaf36`), install dependencies (`npm ci`), verify gitignored local env configuration | **PASS** |
| Phase 2 — Baseline Verification | Run `npm test`, `npm run lint`, and `npm run build` | **PASS** |
| Phase 3 — EMS Code Review & Non-Auth QA | Review all EMS modules, hooks, services, schemas, UI components, APIs; author 9 non-authenticated EMS regression tests | **PASS (9 Defects Logged)** |
| Phase 4 — QA Documentation & Submission | Produce progress report, test matrix, defect register, and QA checklists; review for security | **PASS** |
| Phase 5 — BFF Runtime & Authenticated E2E QA | Start DO worker + Pages BFF, verify `AUTH_SESSION_STORE` / `AUTH_RATE_LIMIT`, test all 4 roles, verify DB/RLS & live browser UI | **BLOCKED / NOT EXECUTED** |

---

## 2. Completed Testing Activities

1. **Git Synchronization & Hygiene:**
   - Verified clean workspace on `feature/ems-qa` and merged `origin/feature/core-integration` (`abcaf36`) cleanly via fast-forward (`69c31e7..abcaf36`).
   - Verified `.env.local` and `.dev.vars` variable names exist without exposing values, and confirmed both files are ignored by `.gitignore`.
2. **Baseline Build, Lint & Automated Tests:**
   - Verified clean dependency installation via `npm ci` (`393` packages; postinstall scripts for `esbuild@0.28.2` and `workerd@1.20261208.1` left unapproved).
   - Verified TypeScript compilation (`tsc -b`), Vite production bundle (`vite build`), Oxlint (`oxlint`), and full Vitest suite (`vitest run`).
3. **EMS Module Static Review & Architecture Audit:**
   - Reviewed **Employee Directory** (`EmployeeDirectoryPage.tsx`, `employee-directory.ts`), **Employee Profile & Capacity** (`EmployeeProfilePage.tsx`, `useEmployeeDirectory.ts`, `employee-capacity.service.ts`), **User Management** (`UsersPage.tsx`, `InviteEmployeeModal.tsx`, `EditEmployeeModal.tsx`, `users.service.ts`), **Leaves & Approvals & History** (`LeavesPage.tsx`, `LeaveApprovalsPage.tsx`, `EmployeeLeaveHistoryPage.tsx`, `ApplyLeaveDialog.tsx`, `LeaveDecisionDialog.tsx`, `LeaveDetailsDrawerContent.tsx`, `leaves.service.ts`, `leave-helpers.ts`), **Time Logs** (`MyTimeLogsPage.tsx`, `TimeLogsManagementPage.tsx`, `ActiveTimerBar.tsx`, `time-logs.service.ts`), **Routing & Navigation** (`router.tsx`, `navigation.ts`, `TopNavbar.tsx`), **BFF Functions & DO Worker** (`functions/`, `workers/auth-session-do/`), and **Supabase Edge Function** (`supabase/functions/admin-invite-user/`).
4. **Non-Authenticated Regression Test Expansion (Uncommitted Local QA Suite):**
   - Added 2 regression test files (`9` new unit tests) covering capacity state transitions, leave window clipping, `users.service.ts` error extraction and resend-invite rate-limit handling, EMS role-based navigation gating, `leaves.service.ts` error mapping, department lead blank/missing-employee guards, and `time-logs` schema/summary edge cases.

---

## 3. Actual Test Execution Results

| Check | Command | Actual Observed Result | Status |
|---|---|---|---|
| Dependency Installation | `npm ci` | Exited `0`; added `393` packages cleanly | **PASS** |
| Unit & Regression Tests | `npm test` (`vitest run`) | Exited `0`; **26 test files, 116 tests passed** (`24` baseline files / `107` tests + `2` new EMS QA files / `9` tests), `0` failures | **PASS** |
| Linter | `npm run lint` (`oxlint`) | Exited `0`; **0 errors, 7 pre-existing warnings** (`194` files scanned) | **PASS** |
| Production Build | `npm run build` (`tsc -b && vite build`) | Exited `0`; `2,699` modules transformed and bundled into `dist/` | **PASS** |
| DO Worker Local Startup | `npx wrangler dev --config workers/auth-session-do/wrangler.toml` | Exited `1` (`spawn UNKNOWN` blocking `workerd.exe`) | **BLOCKED** |
| Pages BFF & DO Connectivity | `npm run dev:bff` & `AUTH_SESSION_STORE` / `AUTH_RATE_LIMIT` checks | Not started while `workerd.exe` restriction is active | **BLOCKED** |
| Live 4-Role Auth, DB/RLS & Browser UI | `QA-AUTH-01`..`05`, `QA-DB-01`, `QA-UI-01` | Requires BFF runtime + authorized role credentials / DB access | **BLOCKED / NOT EXECUTED** |

---

## 4. Summary of Identified Issues

Static code review and regression test authoring identified **9 open defects** (**4 High**, **5 Medium**) — none have been fixed yet and all are documented in `EMS_QA_DEFECT_REGISTER.md`:

- **High (4):**
  1. `calculateEmployeeCapacity` sets `eligibleForNewTasks: params.isActive`, returning `true` for employees who are `'on_leave'` or `'at_capacity'`.
  2. `LeaveDecisionDialog` requires a rejection `reviewNote` (`>= 3` chars) and states it is required for `review_leave`, then discards it without sending it to the backend RPC.
  3. `getKolkataDateBounds('week')` calls `getUTCDay()` on an IST midnight `Date`, shifting `'week'` start calculations by 1 day.
  4. `useEmployeeCapacity` unconditionally queries `leaves` and `time_logs` even when `canViewEmployeeLeaveDetails` is `false`, failing the capacity card if RLS restricts colleague leave records.
- **Medium (5):**
  5. `getCapacityWindow` and `countApprovedLeaveDays` count weekend calendar days as working days.
  6. Redundant directory queries in `EmployeeDirectoryPage` (per keystroke) and duplicate pending leave queries in `LeaveApprovalsPage`.
  7. `MyTimeLogsPage` and `TimeLogsManagementPage` display raw `task_id`/`user_id` UUIDs and omit a UI self-verification check.
  8. `UsersPage` runs `updateEmployeeProfile` and `setUserRole` as two separate sequential mutations without rollback handling.
  9. `docs/DIRECTOR_USER_MANAGEMENT_API.md` documents `department_id` and `daily_capacity_hours` instead of the implemented `department` and `daily_capacity_hrs`; `formatKolkataBusinessDate` is duplicated across two modules; `/forgot-password` renders a placeholder; `TopNavbar` uses static mock notifications.

*(In addition, 7 pre-existing Oxlint warnings remain unchanged from the integration baseline.)*

---

## 5. Windows Application Control Blocker

> **Environment-Level Blocker:**  
> Cloudflare Wrangler's `workerd.exe` remains blocked by Windows Application Control policy. IT team intervention is required. No attempt has been made to bypass or disable Windows security policies. Durable Object connectivity, BFF runtime, and authenticated testing remain **BLOCKED / NOT EXECUTED** until the required environment and credentials are available.

---

## 6. Pending Runtime and Authenticated Testing & Remaining Activities

1. **IT Intervention (`BLOCKED`):** Whitelist/approve `workerd.exe` under Windows Application Control.
2. **Two-Terminal BFF & Durable Object Startup (`QA-BFF-01` – `QA-BFF-05`):**
   - Terminal 1: `npx wrangler dev --config workers/auth-session-do/wrangler.toml` (keep running)
   - Terminal 2: `npm run dev:bff` (keep running), open `http://localhost:8788`
   - Verify `AUTH_SESSION_STORE` and `AUTH_RATE_LIMIT` are connected (neither showing `"local [not connected]"`), inspect logs, and verify `APP_ORIGIN` and frontend-to-BFF connectivity.
3. **BFF Auth & Proxy Verification (`QA-BFF-06`, `QA-BFF-07`):** Verify session cookie auth, 5-attempt rate-limit lockout (`429`), logout revocation, Supabase proxy forwarding, and CSRF/path rejection.
4. **Provision Authorized Test Accounts & Run Live Role QA (`QA-AUTH-01` – `QA-AUTH-05`):** Execute full workflows across **Director**, **System Manager**, **Department Lead**, and **Employee**.
5. **Database/RLS & Browser UI Verification (`QA-DB-01`, `QA-UI-01`):** Confirm Postgres RLS/triggers/RPCs and test live responsive UI across `375px`, `768px`, and `1280px`.
6. **Defect Triage & Final Sign-off:** Prioritize and verify fixes for the 9 logged defects before declaring EMS QA complete.
