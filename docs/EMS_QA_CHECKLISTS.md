# CMS-EMS — EMS QA Checklists

**Branch:** `fix/ems-final-completion`
**Latest Commit:** `f99fbad` *(with local Priorities 1–5 refinements)*
**Last Updated:** 2026-12-16

---

## 1. Environment & Git Checklist
- [x] `node --version` (`v26.15.0`) and `npm --version` (`11.21.3`) verified.
- [x] `.env.local` and `.dev.vars` exist locally with required keys and are gitignored.
- [x] Branch `fix/ems-final-completion` synchronized with `origin/feature/core-integration` (`250fb46` via `5dba8c0`) and `stash@{0}` preserved.
- [x] `workerd.exe` Windows Application Control blocker resolved (`workerd 2026-12-08`); DO worker (`127.0.0.1:8787`) and Pages BFF (`127.0.0.1:8788`) operational.

## 2. Frontend Development & Automated Regression Checklist
- [x] `DEF-EMS-01`–`04` integrated (`9c7d650`); Option A Director 403 fix & `Pending Commercial` UI error/loading/retry handling integrated (`f5c0042`).
- [x] `DEF-EMS-05`–`09` implemented and unit-tested (`f99fbad`).
- [x] Priorities 1–5 frontend completions implemented (`TasksPage` edit/reassign/archive/employee selector/`createTaskSchema`, `MyTasksPage` blocked note & done proof modal, `ReportsPage`/`DashboardPage` non-director capacity lookup, readable CSV exports, Dashboard Active Timer across roles, Commercial Zod checks & readable names, `EmployeeProfilePage` single directory query, `UsersPage` Edit mutation reset).
- [x] Full unit test suite passed (`31` files, `153` tests, `0` failures).
- [x] Linter (`0` errors, `7` pre-existing warnings) and production build (`tsc -b && vite build`) passed.

## 3. Live Browser & Multi-Role QA Checklist (**PARTIALLY EXECUTED — BLOCKED ON CHROME DEVTOOLS / CMS / DB**)
- [x] Live Director Login, Director Dashboard, `/director/commercial-submissions` (`director_submissions()`), and `/my-commercial-submissions` redirect verified PASS.
- [ ] Enable Chrome remote debugging (`chrome://inspect/#remote-debugging`) so automated DevTools QA can attach.
- [ ] Execute live **Employee Directory** & **Employee Capacity** QA across roles (Sunday excluded under Mon–Sat workweek, `'Restricted'` display for unauthorized viewers).
- [ ] Execute live **Leave Management** & **Leave Approvals** QA (create synthetic request, approve, reject, verify `DEF-EMS-02` disclaimer).
- [ ] Execute live **Employee Record Isolation** & multi-role auth checks (`Director`, `System Manager`, `Department Lead`, `Employee`).
- [ ] Capture exact HTTP/RLS error on System Manager `Pending Commercial` (`commercial_submissions`) for backend resolution.
- [ ] *(Blocked by CMS)* Resume **Project → Task Assignment → Employee Task → Start Timer → Stop Timer → Time Log Verification** once CMS fixes Client Creation and Lead-to-Project Conversion.

## 4. Database Approval & Final Sign-Off Checklist (**INCOMPLETE — DO NOT SIGN OFF YET**)
- [ ] Backend approval & migration for `commercial_submissions` `SELECT` permissions (`system_manager`).
- [ ] Backend approval & migration for `DEF-EMS-02` `review_leave` rejection-note persistence (currently local confirmation only).
- [ ] Reconcile authoritative SQL against `001_initial_schema.sql`.
- [ ] Commit & push final reviewed changes on `fix/ems-final-completion` after review.
- [ ] **Final EMS QA Sign-Off:** **PENDING LIVE EXECUTION**
