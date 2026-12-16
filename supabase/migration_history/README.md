# Supabase Migration Version History

| Version | File | Status | Notes |
|---|---|---|---|
| `001` | `001_initial_schema.sql` | **Applied (Frozen)** | Managed in Supabase project `qguixqzsfykvjbmwvpif`; not reconstructed locally. |
| `002` | `002_fix_operational_table_privileges.sql` | **Superseded / Not Applied** | Archived in `supabase/migration_history/`; granted overly broad `UPDATE`/table privileges. |
| `003` | `003_fix_operational_table_privileges.sql` | **Prepared / Pending** | Grants only `SELECT, INSERT` on `commercial_submissions`, `INSERT` on `leaves`, and `INSERT` on `time_logs` to `authenticated`. Rollback in `supabase/rollbacks/003_rollback_operational_table_privileges.sql`. |
