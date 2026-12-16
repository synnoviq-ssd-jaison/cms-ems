# Supabase Migration Version History

| Version | File | Status | Notes |
|---|---|---|---|
| `001` | `001_initial_schema.sql` | **Applied (Frozen)** | Managed in Supabase project `qguixqzsfykvjbmwvpif`; not reconstructed locally. |
| `002` | `002_fix_operational_table_privileges.sql` | **Superseded / Not Applied** | Archived in `supabase/migration_history/`; granted overly broad `UPDATE`/table privileges. |
| `003` | `003_fix_operational_table_privileges.sql` | **Applied to Test DB (16 Dec 2026)** | Grants `SELECT, INSERT` on `commercial_submissions`, `INSERT` on `leaves`, and `INSERT` on `time_logs` to `authenticated`. Rollback in `supabase/rollbacks/003_rollback_operational_table_privileges.sql`. |

## Application Status
- **Authorized Test Database (`qguixqzsfykvjbmwvpif`):** Migration `003` was manually applied on **16 December 2026**, and all required table privileges were verified.
- **Remote CLI Migration History:** Unavailable in this environment (no `SUPABASE_DB_PASSWORD` / `SUPABASE_ACCESS_TOKEN`).
- **Production Database:** Migration `003` has **not** been executed in production.
