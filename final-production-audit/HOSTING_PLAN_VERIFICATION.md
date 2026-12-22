# Hosting Plan Verification

| Service | Resource | Plan Status | Evidence |
|---|---|---|---|
| Cloudflare Pages | `cms-ems` | **PENDING CONFIRMATION** | Billing tier not exposed by `wrangler whoami` |
| Cloudflare Workers | `cms-ems-auth-do` | **PENDING CONFIRMATION** | Billing tier not exposed by `wrangler whoami` |
| Cloudflare Durable Objects | `AuthSessionStore`, `AuthRateLimiter` | **PENDING CONFIRMATION** | `new_sqlite_classes` configured in `wrangler.toml` |
| Supabase Production | `cms-ems-prod` (`yjypbdxascwmdgvjzyrd`) | **PENDING CONFIRMATION** | `ACTIVE_HEALTHY` via `supabase projects list`; billing tier not exposed |
