# CMS-EMS Production Deployment Runbook

## 1. Deployment Order
1. **Deploy Durable Object Companion Worker first**:
   ```bash
   npx wrangler deploy --config workers/auth-session-do/wrangler.toml
   ```
   Verify `AuthSessionStore` and `AuthRateLimiter` migrations (`v1`) are active.
2. **Build & Deploy Cloudflare Pages + BFF Functions**:
   ```bash
   npm run build
   npx wrangler pages deploy ./dist --project-name cms-ems
   ```

## 2. Required Production Environment Variables & Secrets
- **Cloudflare Pages Build Variables**:
  - `VITE_SUPABASE_URL`: Production Supabase project URL
  - `VITE_SUPABASE_PUBLISHABLE_KEY`: Production Supabase publishable key
- **Cloudflare Pages Functions Secrets**:
  - `SUPABASE_URL`: Production Supabase project URL
  - `SUPABASE_ANON_KEY`: Production Supabase publishable/anon key
  - `AUTH_LOCKOUT_DURATION_MS`: `900000` (15 minutes)
  - `APP_ORIGIN`: `https://<production-domain>`
- **Supabase Auth Redirect URLs**:
  - `https://<production-domain>/reset-password`
  - `https://<production-domain>/accept-invite`

## 3. Security & Smoke Verification
- Confirm `cms_ems_sid` cookie is `HttpOnly`, `SameSite=Lax`, `Secure` (over HTTPS), `Max-Age=28800`.
- Verify `/api/auth/session` returns `401` when unauthenticated.
- Verify Director login, session refresh persistence, and logout invalidation.

## 4. Rollback Procedure
- Roll back Cloudflare Pages deployment to the previous verified deployment in Cloudflare Dashboard → Pages → Deployments.
- Keep `workers/auth-session-do` backward-compatible; never delete Durable Object migrations in production.
