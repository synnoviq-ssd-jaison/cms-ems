# Backend Test Report — Director User Management

## Environment

- **Supabase Project Ref**: `qguixqzsfykvjbmwvpif`
- **Local Test Runner**: Vitest (`npm test`)
- **Supabase CLI**: Not installed on host
- **Deno**: Not installed on host

## Test Results

| Scenario | Status | Notes |
| --- | --- | --- |
| Request validation (valid payload, email normalization) | PASS | Verified in `supabase/tests/admin-invite-user.test.ts` |
| Invalid email, role, department UUID, daily capacity | PASS | Verified in `supabase/tests/admin-invite-user.test.ts` |
| CORS & JSON/Error response formatting | PASS | Verified in `supabase/tests/admin-invite-user.test.ts` |
| Secret key protection in frontend `.env` / `.env.local` | PASS | Only `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY` present |
| Live `admin-invite-user` CORS preflight (`OPTIONS`) | PASS | Returned `200` from `https://qguixqzsfykvjbmwvpif.supabase.co/functions/v1/admin-invite-user` |
| Live `admin-invite-user` unauthenticated `POST` | PASS | Returned `401` when `Authorization` header is missing |
| Valid active Director invitation (live) | PENDING | Requires Director test account JWT |
| Missing/invalid auth token, non-Director, inactive Director (live) | PENDING | Requires test account JWTs for each role |
| Duplicate email, trigger sync, RPC integration (live) | PENDING | Requires Director test account JWT |
| Invitation email delivery (live) | PENDING | Requires authorized test email and Director JWT |
