# Remaining Defects & Missing Features

| ID / Area | Classification | Severity | Module | Details & Evidence |
|---|---|---|---|---|
| `DEF-EMS-02` | Open Defect (Pending Backend Approval) | Medium | Leaves (`review_leave`) | Rejection-note persistence in database remains pending backend approval. |
| Department Lead Project Visibility | **Resolved / Intended RLS Behavior** | N/A | Projects (`project_read`) | `private.can_read_project(id)` intentionally restricts Dept Leads to projects where `lead_owner_id` is in their department or they have an assigned task. |
| Daily Employee Attendance | **Outside MVP Scope** | N/A | EMS | Not part of the approved CMS-EMS MVP schema (`001_initial_schema.sql` / `prod_schema_snapshot.sql`). |
| Temporary BFF Diagnostic Logging | **Open Defect** | Low | Auth (`functions/api/auth/login.ts`) | Temporary `[auth/login] diag:` logging must be removed before final sign-off. |
