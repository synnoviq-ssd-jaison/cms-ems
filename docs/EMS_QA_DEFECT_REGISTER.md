# CMS-EMS — EMS QA Defect Register

**Branch:** `feature/ems-qa`  
**Verified Base Commit:** `abcaf36`  
**Last Updated:** 2026-12-15  

> **Important Note:** All defects below were identified during static code review and regression test authoring on `feature/ems-qa`. **None of these defects have been fixed in application source code.**

---

## Summary Counts

| Severity | Open / Not Fixed | Fixed | Total |
|---|---|---|---|
| **High** | 4 | 0 | 4 |
| **Medium** | 5 | 0 | 5 |
| **Total** | **9** | **0** | **9** |

*(In addition, 7 pre-existing Oxlint warnings exist from the integration baseline and are tracked separately from new EMS defects.)*

---

## High-Severity Defects

### DEF-EMS-01 — `eligibleForNewTasks` Ignores `on_leave` and `at_capacity` Statuses
- **Severity:** High
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review and regression test `ems-users-capacity-qa.test.ts`)*
- **Affected Module & Files:**
  - Users / Employee Capacity: `src/modules/users/services/employee-capacity.service.ts` (line `169`)
- **Description:**  
  `calculateEmployeeCapacity()` sets `eligibleForNewTasks: params.isActive` without checking `availabilityStatus` or `remainingCapacityHours`. Even when an active employee has `availabilityStatus: 'on_leave'` (`leaveAdjustedCapacityHours: 0`) or `availabilityStatus: 'at_capacity'` (`remainingCapacityHours: 0`), `eligibleForNewTasks` still evaluates to `true`.
- **Impact:**  
  Task assignment or capacity-planning consumers relying on `eligibleForNewTasks` may treat fully on-leave or overloaded employees as eligible for new tasks.
- **Recommended Corrective Action:**  
  Update `calculateEmployeeCapacity()` to derive `eligibleForNewTasks: params.isActive && availabilityStatus === 'available'` (or `remainingCapacityHours > 0`), and add regression assertions expecting `false` for `on_leave` and `at_capacity`.

---

### DEF-EMS-02 — Rejection Note (`reviewNote`) Required in UI Then Silently Discarded
- **Severity:** High
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review)*
- **Affected Module & Files:**
  - Leaves / Leave Approval Management: `src/modules/leaves/components/LeaveDecisionDialog.tsx` (lines `25–37`, `89–102`, `160–187`)
  - Leaves Service: `src/modules/leaves/services/leaves.service.ts` (lines `131–135`)
- **Description:**  
  When rejecting a leave request, `LeaveDecisionDialog` enforces `rejectFormSchema` (requiring `reviewNote` of at least 3 characters) and displays the hint `"Required before submitting rejection via review_leave"`. However, `executeDecision()` calls `onConfirmDecision(leave.id, decision)` without `reviewNote`, and `reviewLeaveRequest()` only invokes `supabase.rpc('review_leave', { leave_id: input.leave_id, decision: input.decision })`.
- **Impact:**  
  Reviewers are forced to enter a rejection justification under the impression it is saved and sent to `review_leave`, when in fact the text is silently discarded and never persisted.
- **Recommended Corrective Action:**  
  Confirm with the backend team whether `review_leave` accepts a reason/note parameter. If supported, pass `reviewNote` through `ReviewLeavePayload` to the RPC; if not supported by the schema/RPC, remove the misleading UI requirement/copy or mark it clearly as non-persisted confirmation text.

---

### DEF-EMS-03 — IST Week-Bounds Calculation Off by One Day (`getUTCDay()` on Midnight IST)
- **Severity:** High
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review of `reports.utils.ts` and `getCapacityWindow('week')`)*
- **Affected Module & Files:**
  - Reports Date Utility (shared by EMS): `src/modules/reports/utils/reports.utils.ts` (lines `34–43`)
  - EMS Directory / Capacity Consumers: `src/modules/users/utils/employee-directory.ts` (line `68`), `EmployeeDirectoryPage.tsx`, `EmployeeProfilePage.tsx`, `LeaveDetailsDrawerContent.tsx`
- **Description:**  
  In `getKolkataDateBounds('week')`, `const base = new Date('${today}T00:00:00+05:30')` represents midnight IST, which corresponds to `18:30 UTC` of the **previous calendar day**. Line `36` then calls `base.getUTCDay()`, returning the previous UTC day's weekday instead of the IST weekday.
- **Impact:**  
  Every `'week'` capacity window in IST is shifted by 1 day (e.g., on a Tuesday it computes `today..today` = `1` day instead of Monday–Tuesday = `2` days; on a Monday it computes a 7-day range starting the prior Tuesday), skewing weekly normal capacity, approved leave days, and recorded hours.
- **Recommended Corrective Action:**  
  Compute the weekday directly from the `YYYY-MM-DD` string using `Date.UTC(year, month - 1, day)` and `getUTCDay()` (so the calendar date is evaluated without an `18:30 UTC` day-shift), and add unit tests covering every day of the week in `Asia/Kolkata`.

---

### DEF-EMS-04 — Unconditional `leaves` & `time_logs` Queries in `useEmployeeCapacity` Break Capacity Card on Restricted Profiles
- **Severity:** High
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review)*
- **Affected Module & Files:**
  - Users / Employee Capacity Hook: `src/modules/users/hooks/useEmployeeDirectory.ts` (lines `32–89`)
  - Employee Profile Page: `src/modules/users/pages/EmployeeProfilePage.tsx` (lines `234–239`, `537–545`)
- **Description:**  
  `EmployeeProfilePage` restricts the Leave Information section using `canViewEmployeeLeaveDetails(user, employee)`, yet unconditionally invokes `useEmployeeCapacity()` for `employee.id`. `useEmployeeCapacity()` executes `useLeaves({ userId })` and `useTimeLogs({ userId })` and aggregates `isError: employeeQuery.isError || leavesQuery.isError || tasksQuery.isError || logsQuery.isError`. On `EmployeeProfilePage`, any `isError` hides the entire "Working & Capacity Information" panel.
- **Impact:**  
  If Postgres RLS denies an `employee` (or cross-department `dept_lead`) from reading a colleague's `leaves` or `time_logs`, `useEmployeeCapacity` errors out and breaks the entire capacity panel on `EmployeeProfilePage`.
- **Recommended Corrective Action:**  
  Gate `useLeaves` (and `useTimeLogs` if restricted by RLS) inside `useEmployeeCapacity` based on authorization, or isolate leave/time-log errors from blocking base capacity metrics (`daily_capacity_hrs`, assigned tasks) with a graceful partial-data state.

---

## Medium-Severity Defects

### DEF-EMS-05 — Capacity `workingDays` and `countApprovedLeaveDays` Include Weekends
- **Severity:** Medium
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review)*
- **Affected Module & Files:**
  - `src/modules/users/utils/employee-directory.ts` (lines `63–81`)
  - `src/modules/users/services/employee-capacity.service.ts` (lines `84–131`)
- **Description:**  
  `getCapacityWindow` computes `workingDays` as total inclusive calendar days (`Math.floor((endMs - startMs) / 86_400_000) + 1`), and `countApprovedLeaveDays` counts every calendar day inside an approved leave span (including Saturdays and Sundays).
- **Impact:**  
  Weekly or monthly normal capacity hours (and leave deductions spanning weekends) include non-working weekend days unless company policy defines a 7-day workweek.
- **Recommended Corrective Action:**  
  Confirm business workweek rules (e.g., Mon–Fri vs Mon–Sat) with stakeholders and exclude non-working weekend days from both `workingDays` and `countApprovedLeaveDays`.

---

### DEF-EMS-06 — Redundant Directory & Leave Queries on `EmployeeDirectoryPage` and `LeaveApprovalsPage`
- **Severity:** Medium
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review)*
- **Affected Module & Files:**
  - `src/modules/users/pages/EmployeeDirectoryPage.tsx` (lines `198–204`)
  - `src/modules/users/services/employee-capacity.service.ts` (lines `58–67`)
  - `src/modules/leaves/pages/LeaveApprovalsPage.tsx` (lines `70–72`)
- **Description:**  
  `EmployeeDirectoryPage` runs two `useDirectoryEmployees` queries (`{}` and `{ search, department, role, status }`); every keystroke in `searchQuery` triggers a new Supabase `users` query even though search filtering is performed client-side. Similarly, `LeaveApprovalsPage` runs both `useLeaves({})` and `usePendingLeaves()` simultaneously on mount.
- **Impact:**  
  Unnecessary network/BFF traffic and query churn during typing or initial page load.
- **Recommended Corrective Action:**  
  Filter the already-fetched `allEmployees` client-side in `EmployeeDirectoryPage` (or debounce/server-filter search), and derive pending leaves from the single `useLeaves({})` query in `LeaveApprovalsPage`.

---

### DEF-EMS-07 — Raw UUIDs Displayed and Missing UI Self-Verification Guard in Time Logs Pages
- **Severity:** Medium
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review)*
- **Affected Module & Files:**
  - `src/modules/time-logs/pages/MyTimeLogsPage.tsx` (lines `95`, `105`)
  - `src/modules/time-logs/pages/TimeLogsManagementPage.tsx` (lines `99–111`, `119`)
- **Description:**  
  `MyTimeLogsPage` displays raw `log.task_id` UUIDs instead of task titles, and `TimeLogsManagementPage` displays raw `log.user_id` and `log.task_id` UUIDs instead of employee names and task titles. Additionally, `TimeLogsManagementPage` renders the `Verify` action for any ended unverified log without checking `log.user_id !== user?.id` in the UI.
- **Impact:**  
  Poor usability when reviewing logs by UUID, and reviewers may attempt to verify their own time logs in the UI before hitting backend RPC restrictions.
- **Recommended Corrective Action:**  
  Map employee and task IDs to human-readable names/titles via existing directory and task queries, and hide/disable `Verify` when `log.user_id === user?.id` (depending on business policy).

---

### DEF-EMS-08 — Sequential Non-Atomic Profile and Role Updates in `UsersPage`
- **Severity:** Medium
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review)*
- **Affected Module & Files:**
  - `src/modules/users/pages/UsersPage.tsx` (lines `66–87`)
- **Description:**  
  `handleEditSubmit` awaits `updateMutation.mutateAsync(...)` (`update_user_profile`) and then conditionally awaits `roleMutation.mutateAsync(...)` (`set_user_role`). If the profile update succeeds and `set_user_role` fails, the profile changes remain committed while the modal stays open displaying an error and stale `editingEmployee.role`.
- **Impact:**  
  Partial save state on role-update errors can confuse directors when retrying submission.
- **Recommended Corrective Action:**  
  Close or sync `editingEmployee` state after a successful `updateMutation`, or surface clear partial-success feedback if `roleMutation` fails.

---

### DEF-EMS-09 — Stale API Documentation, Duplicate Date Helper, and Placeholder Routes/Notifications
- **Severity:** Medium
- **Verification Status:** **OPEN / NOT FIXED** *(Confirmed via static review)*
- **Affected Module & Files:**
  - `docs/DIRECTOR_USER_MANAGEMENT_API.md` vs `supabase/functions/_shared/validation.ts` & `src/modules/users/services/users.service.ts`
  - `src/modules/users/utils/employee-profile.ts` (lines `86–100`) & `src/modules/leaves/utils/leave-helpers.ts` (lines `72–88`)
  - `src/app/router.tsx` (lines `37–44`) & `src/components/layout/TopNavbar.tsx` (lines `21–29`, `44–46`)
- **Description:**  
  1. `docs/DIRECTOR_USER_MANAGEMENT_API.md` documents request fields `department_id` (UUID) and `daily_capacity_hours`, whereas both `admin-invite-user` validation and `users.service.ts` actually use `department` (string) and `daily_capacity_hrs`.
  2. `formatKolkataBusinessDate` is duplicated between `employee-profile.ts` and `leave-helpers.ts`.
  3. `/forgot-password` in `router.tsx` renders a placeholder (`"Forgot password page placeholder"`), and `TopNavbar.tsx` uses `INITIAL_MOCK_NOTIFICATIONS` and omits route titles for `/my-time-logs`, `/time-logs`, etc.
- **Impact:**  
  Integration confusion for API consumers, duplicated date formatting maintenance, and incomplete navbar/forgot-password UI polish.
- **Recommended Corrective Action:**  
  Update `docs/DIRECTOR_USER_MANAGEMENT_API.md` to match `department` and `daily_capacity_hrs`, consolidate `formatKolkataBusinessDate` into a shared utility, and complete `/forgot-password` and `TopNavbar` route titles/notifications in a follow-up PR.
