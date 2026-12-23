# Supabase Migration Version History

| Version | File | Status | Notes |
|---|---|---|---|
| `001` | `001_initial_schema.sql` | **Applied (Frozen)** | Managed in Supabase project `qguixqzsfykvjbmwvpif`; not reconstructed locally. |
| `002` | `002_fix_operational_table_privileges.sql` | **Superseded / Not Applied** | Archived in `supabase/migration_history/`; granted overly broad `UPDATE`/table privileges. |
| `003` | `003_fix_operational_table_privileges.sql` | **Applied to Test DB (16 Dec 2026)** | Grants `SELECT, INSERT` on `commercial_submissions`, `INSERT` on `leaves`, and `INSERT` on `time_logs` to `authenticated`. Rollback in `supabase/rollbacks/003_rollback_operational_table_privileges.sql`. |
| `004` | `004_add_task_archive_rpc.sql` | **Applied to Test DB (16 Dec 2026)** | Adds hardened `public.archive_task(uuid)` RPC (`SECURITY DEFINER`, `SET search_path TO ''`, `authenticated` only). Rollback in `supabase/rollbacks/004_rollback_task_archive_rpc.sql`. |

## Application Status
- **Authorized Test Database (`qguixqzsfykvjbmwvpif`):** Migrations `003` and `004` were manually applied on **16 December 2026** and verified.
- **Remote CLI Migration History:** Unavailable in this environment (no `SUPABASE_DB_PASSWORD` / `SUPABASE_ACCESS_TOKEN`).
- **Production Database:** Migrations `003` and `004` have **not** been executed in production.
