# Migration 012 Rollback Strategy

There is **intentionally no `012_rollback_fix_review_leave_with_policy_columns.sql` script** in this repository.

## Why Migration 012 Must Not Be Rolled Back to Migration 009
- **Migration `009` (`009_leave_policy_enforcement.sql`) contains a defect:** its `public.review_leave_with_policy(uuid, public.review_status, text)` RPC writes to non-existent `reviewed_by` and `reviewed_at` columns on `public.leaves` (and omits `deleted_at IS NULL` filtering).
- **Migration `012` (`012_fix_review_leave_with_policy_columns.sql`) corrects that defect** by writing to the real `approved_by` column and adding `deleted_at IS NULL`.
- **Migration `013` (`013_fix_cross_month_leave_paid_days.sql`) supersedes Migration `012`** by fixing cross-month paid-day allocation while retaining the `012` column correction.

Restoring the broken Migration `009` implementation would immediately break leave approvals/rejections in PostgreSQL.

## Partial Rollback vs. Complete Rollback

| Rollback Goal | Safe Procedure | Result |
|---|---|---|
| **Partial rollback (revert `013` cross-month logic only)** | Run `013_rollback_cross_month_leave_paid_days.sql` (after rolling back `017`–`014` if applied). | Restores the **corrected Migration `012`** version of `review_leave_with_policy(uuid, public.review_status, text)`. Does **not** revert to broken `009`. |
| **Complete rollback below `009` (remove leave policy feature entirely)** | Execute in reverse order: `017 → 016 → 015 → 014 → 013 → (skip 012) → 011 → 010 → 009`. | `009_rollback_leave_policy_enforcement.sql` safely executes `DROP FUNCTION IF EXISTS public.review_leave_with_policy(uuid, public.review_status, text);` along with `submit_leave_request`, storage policies, and leave-policy columns. |

## Important Notes
- Never execute a partial rollback that leaves `009` active without `012`/`013`.
- Rolling back `009` drops the leave-policy columns on `public.leaves` (destructive to data stored in those columns); prefer PITR/backup restore for production emergencies.
