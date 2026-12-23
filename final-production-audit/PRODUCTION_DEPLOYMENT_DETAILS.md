# Production Deployment Details

- **Local Branch:** `feature/final-integration`
- **Local Commit SHA:** `d80efd2eabd87a73be3dcff445d549dd5c7fb558`
- **Remote Branch SHA (`origin/feature/final-integration`):** `d80efd2eabd87a73be3dcff445d549dd5c7fb558`
- **Active Production URL:** `https://cms-ems.pages.dev` (`PROD_HOME=200`, `PROD_SESSION=401`)
- **Latest Production Deployment URL:** `https://5c462489.cms-ems.pages.dev` (deployed `2026-12-17T06:21:29Z` / `11:51:29 IST` with `--commit-dirty=true`)
- **Uncommitted Changes Included in Production Deploy:**
  - `M wrangler.toml` (`[vars] SUPABASE_URL = "https://yjypbdxascwmdgvjzyrd.supabase.co"`)
  - `M functions/api/auth/login.ts` (temporary sanitized diagnostic logging)
- **Durable Object Companion Worker:** `cms-ems-auth-do` (`https://cms-ems-auth-do.cms-ems.workers.dev`, Version `1dc2c4e8-cb61-43ca-8b41-ff63c204d208`)
- **Production Supabase Project:** `cms-ems-prod` (`yjypbdxascwmdgvjzyrd`, `eu-west-1`)
