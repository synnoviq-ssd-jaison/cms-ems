# CMS-EMS — EMS QA Defect Register

**Branch:** `fix/ems-final-completion`
**Latest Commit:** `f99fbad` *(plus uncommitted local Priorities 1–5 refinements)*
**Last Updated:** 2026-12-16

> **Status Policy:** **IMPLEMENTED (Unit)** denotes code fix + mocked Vitest regression tests pass; **live browser / Supabase RLS/RPC verification** remains required separately and is never claimed passed from unit tests alone.

---

## Summary Counts

| Defect ID | Severity | Code & Unit Status | Live Browser / DB Status | Commit / Scope |
|---|---|---|---|---|
| **Director 403 (`/my-commercial-submissions`)** | High | **IMPLEMENTED** | **PASS** *(Director redirect & `/director/commercial-submissions` verified live)* | `f5c0042` |
| **System Manager `Pending Commercial` Error** | High | **PARTIAL** *(Frontend loading/error/retry UI fixed)* | **BLOCKED / PENDING BACKEND APPROVAL** *(Needs `commercial_submissions` RLS inspection)* | `f5c0042` |
| **DEF-EMS-01** | High | **IMPLEMENTED (Unit)** | **PENDING** | `9c7d650` |
| **DEF-EMS-02** | High | **PARTIAL** *(Disclaimer & RPC check preserved)* | **PENDING BACKEND APPROVAL** *(No DB persistence on `review_leave`)* | `9c7d650`, `f99fbad` |
| **DEF-EMS-03** | High | **IMPLEMENTED (Unit)** | **PENDING** | `9c7d650` |
| **DEF-EMS-04** | High | **IMPLEMENTED (Unit)** | **BLOCKED** *(Multi-role RLS pending)* | `9c7d650` |
| **DEF-EMS-05** | Medium | **IMPLEMENTED (Unit)** | **PENDING** | `f99fbad` |
| **DEF-EMS-06** | Medium | **IMPLEMENTED (Unit)** | **PENDING** | `f99fbad` + local Priority 5 |
| **DEF-EMS-07** | Medium | **IMPLEMENTED (Unit)** | **BLOCKED** *(CMS Project/Task dependency)* | `f99fbad` |
| **DEF-EMS-08** | Medium | **IMPLEMENTED (Unit)** | **PENDING** | `f99fbad` + local Priority 5 |
| **DEF-EMS-09** | Medium | **IMPLEMENTED (Unit)** | **PENDING** | `f99fbad` |

---

## Detailed Defect Status

### DEF-EMS-01 — `eligibleForNewTasks` Ignores `on_leave` and `at_capacity` Statuses
- **Status:** **IMPLEMENTED (Unit)** in `9c7d650` | Live verification: **PENDING**
- **Affected File:** `src/modules/users/services/employee-capacity.service.ts` (`eligibleForNewTasks: availabilityStatus === 'available'`)
- **Evidence:** Covered by `employee-capacity.test.ts` and `ems-users-capacity-qa.test.ts`.

### DEF-EMS-02 — Rejection Note (`reviewNote`) Persistence Limitation
- **Status:** **PARTIAL (UI disclaimer & tests) / BLOCKED FOR PERSISTENCE (PENDING BACKEND APPROVAL)**
- **Affected Files:** `src/modules/leaves/components/LeaveDecisionDialog.tsx`, `src/modules/leaves/services/leaves.service.ts`
- **Detail:** `LeaveDecisionDialog` enforces a local confirmation check labeled `"Local confirmation check before rejecting (not stored by review_leave RPC)."` because `review_leave` accepts only `{ leave_id, decision }` and `LeaveRecord` has no note/reason column.
- **Database Approval Required:** Adding an approved rejection-note column on `leaves` and note parameter on `review_leave`.

### DEF-EMS-03 — IST Week-Bounds Calculation Off by One Day
- **Status:** **IMPLEMENTED (Unit)** in `9c7d650` | Live verification: **PENDING**
- **Affected Files:** `src/modules/reports/utils/reports.utils.ts` (`Date.UTC` calendar weekday calculation)
- **Evidence:** Verified across Monday, Tuesday, IST midnight, Sunday, and month transition cases in `reports.test.ts` and `ems-users-capacity-qa.test.ts`.

### DEF-EMS-04 — Unconditional `leaves` & `time_logs` Queries in `useEmployeeCapacity`
- **Status:** **IMPLEMENTED (Unit)** in `9c7d650` | Live RLS verification: **BLOCKED**
- **Affected Files:** `src/modules/users/hooks/useEmployeeDirectory.ts` (`resolveEmployeeCapacityQueryAccess`), `EmployeeProfilePage.tsx`, `EmployeeDirectoryPage.tsx`
- **Evidence:** Conditional `{ enabled }` query gating and `'Restricted'` rendering covered by `use-employee-capacity-access.test.ts` and `ems-users-capacity-qa.test.ts`.

### DEF-EMS-05 — Capacity Workweek (`Mon–Sat` Working, `Sun` Non-Working) & IST Timestamp Filtering
- **Status:** **IMPLEMENTED (Unit)** in `f99fbad` | Live verification: **PENDING**
- **Affected Files:** `src/modules/reports/utils/reports.utils.ts` (`isCompanyWorkingDay`, `countCompanyWorkingDays`, `isDateInRange`), `src/modules/users/utils/employee-directory.ts` (`getCapacityWindow`), `src/modules/users/services/employee-capacity.service.ts` (`countApprovedLeaveDays`)
- **Detail:** Confirmed company workweek is Monday–Saturday (Sunday excluded). ISO timestamps in `isDateInRange` normalize via `Asia/Kolkata` business date.

### DEF-EMS-06 — Redundant Directory & Leave Queries
- **Status:** **IMPLEMENTED (Unit)** in `f99fbad` + local Priority 5 | Live Network inspection: **PENDING**
- **Affected Files:** `EmployeeDirectoryPage.tsx` (single `useDirectoryEmployees({})` + `filterDirectoryEmployees`), `LeaveApprovalsPage.tsx` (single `useLeaves({})`, removed redundant `usePendingLeaves`), `EmployeeProfilePage.tsx` (single `allDirectoryQuery` deriving department stats)

### DEF-EMS-07 — Time Logs Labels, Filters, Self-Verify Guard & Timer Affordances
- **Status:** **IMPLEMENTED (Unit)** in `f99fbad` | Live E2E: **BLOCKED (CMS Project/Task dependency)**
- **Affected Files:** `src/modules/time-logs/utils/time-log-helpers.ts`, `ActiveTimerBar.tsx`, `MyTimeLogsPage.tsx`, `TimeLogsManagementPage.tsx`, `TaskDetailsPage.tsx`, `MyTasksPage.tsx`
- **Detail:** Employee/task names resolved cleanly, filters added, self-verification blocked in UI via `canVerifyTimeLog`, employee back-route fixed on `TaskDetailsPage`.

### DEF-EMS-08 — Sequential Non-Atomic Profile & Role Updates in `UsersPage`
- **Status:** **IMPLEMENTED (Unit)** in `f99fbad` + local Priority 5 | Live `/director/users` verification: **PENDING**
- **Affected Files:** `src/modules/users/utils/employee-update.ts` (`executeEmployeeEdit`), `src/modules/users/pages/UsersPage.tsx` (partial-failure handling + mutation state reset on Edit open/close)

### DEF-EMS-09 — API Doc Drift, Duplicate Date Helper & Navbar Titles
- **Status:** **IMPLEMENTED (Unit)** in `f99fbad` | Live UI polish check: **PENDING**
- **Affected Files:** `docs/DIRECTOR_USER_MANAGEMENT_API.md` (updated to `department` & `daily_capacity_hrs`), `reports.utils.ts` / `employee-profile.ts` / `leave-helpers.ts` (shared `formatKolkataBusinessDate`), `TopNavbar.tsx` (complete EMS/Director/Project/Task route titles).
- **Deferred Low-Priority Items:** `/forgot-password` placeholder (`router.tsx`) and static `INITIAL_MOCK_NOTIFICATIONS` (`TopNavbar.tsx`) remain tracked outside current EMS functional defects.
