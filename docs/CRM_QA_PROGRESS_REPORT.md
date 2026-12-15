# CMS-EMS CRM Module — QA Progress Report

- **Date:** 15 December 2026
- **Project:** CMS-EMS (`S:\cms-ems\cms-ems`)
- **Branch / Commit:** `feature/crm-qa` @ `abcaf36` (synchronized with `origin/feature/core-integration`)
- **QA Status:** **NON-BLOCKED QA COMPLETE — LIVE TESTING BLOCKED** *(Live authenticated CRUD, DB/RLS/RPC, and interactive browser verification have NOT been executed.)*

---

## 1. Completed QA Work
1. **Git Synchronization:** Verified clean working tree on `feature/crm-qa` (`69c31e7`), fetched `origin`, and fast-forward merged `origin/feature/core-integration` (`34fe2ea`, `abcaf36`) cleanly with `0` conflicts and `0` local edits to source/config/migrations.
2. **Code & Integration Audit:** Inspected all CRM pages, dialogs, drawers, sections, hooks, services, schemas, utilities, and unit tests, plus routing (`router.tsx`), layout (`Sidebar`, `TopNavbar`, `ContextDrawer`, `DataTable`), BFF (`functions/*`, `workers/auth-session-do/*`, `wrangler.toml`), and cross-module dashboard/report consumers (`reports.service.ts`, `DashboardPage.tsx`).
3. **Automated Baseline Verification (Post-Sync on `abcaf36`):**
   - `npm test` (`vitest run`): **PASSED** — `24` test files passed, `107` tests passed (`17.99s`). Includes all `5` CRM unit/integration files (`18` tests using mocked Supabase/auth services).
   - `npm run lint` (`oxlint`): **PASSED** — `0` errors, `7` pre-existing warnings (`192` files, `750ms`). Zero warnings in `src/modules/crm/`.
   - `npm run build` (`tsc -b && vite build`): **PASSED** — `2699` modules (`3.86s`); pre-existing Vite `__dirname` and >500 kB chunk warnings only.
4. **Local BFF Environment & Unauthenticated Runtime Verification (`http://localhost:8788`):**
   - Verified `.env.local` and `.dev.vars` are ignored in `.gitignore`; created local untracked `.dev.vars` using the existing publishable key without logging secrets.
   - Built and ran `npm run dev:bff` (`wrangler pages dev --port 8788`) cleanly; `.dev.vars` secrets bound locally and Wrangler startup logs confirmed `AUTH_SESSION_STORE` and `AUTH_RATE_LIMIT` (`cms-ems-auth-do`) were both `local [connected]` (resolving prior standalone `[not connected]` observation `CRM-ENV-01`).
   - Verified unauthenticated HTTP endpoints on `http://localhost:8788`: `GET http://localhost:8788/` returned `200 OK`; `GET http://localhost:8788/api/auth/session` returned `401 UNAUTHORIZED` with message `No active session.` (surfaced by PowerShell as a `WebException` on non-2xx status — recorded strictly as an **expected unauthenticated response**, not a successful authenticated-session test); `GET /api/supabase/rest/v1/clients` returned `401 UNAUTHORIZED`; `GET /api/supabase/auth/v1/admin/users` returned `403 FORBIDDEN_PATH` (`Cache-Control: no-store`).
5. **QA Documentation Suite:**
   - [CRM_QA_TEST_MATRIX.md](file:///S:/cms-ems/cms-ems/docs/CRM_QA_TEST_MATRIX.md) — `56` structured test cases across 10 categories (`9` `PASS` unit/static/unauthenticated-BFF, `36` `BLOCKED`, `11` `NOT EXECUTED`).
   - [CRM_QA_DEFECT_REGISTER.md](file:///S:/cms-ems/cms-ems/docs/CRM_QA_DEFECT_REGISTER.md) — `10` static source-code defects (`CRM-DEF-01`–`CRM-DEF-10`, none reproduced live), `3` contract/maintenance risks (`CRM-SUS-01`–`CRM-SUS-03`), and `1` resolved environment setup observation (`CRM-ENV-01`).
   - [CRM_QA_CHECKLISTS.md](file:///S:/cms-ems/cms-ems/docs/CRM_QA_CHECKLISTS.md) — Cross-module regression checklist + Desktop/Laptop/Tablet/Mobile responsive and accessibility checklists (`NOT EXECUTED` in browser).

---

## 2. Key Static Findings & Risks
- **High-Severity Static Defects (Pending Runtime Confirmation):**
  - **CRM-DEF-01:** [ClientFormDialog.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/ClientFormDialog.tsx) collects `contactPhone`, `industry`, `accountOwner`, `status`, and `notes`, which [clients.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/clients.service.ts#L23-L40) discards/hardcodes (`status: 'Active'`), breaking Client `StatusFilter` (`Onboarding`, `At Risk`, `Inactive`).
  - **CRM-DEF-02:** [router.tsx](file:///S:/cms-ems/cms-ems/src/app/router.tsx#L65-L72) mounts `/clients` and `/leads` without `<RoleGuard>`, exposing the CRM UI to direct-URL access by `employee` users (contradicting `navigation.ts` and `reports`).
- **Medium-Severity Static Defects:**
  - **CRM-DEF-03:** Server-side search limits (`company_name` on Clients; `prospect_name`/`title` on Leads) drop contact, email, city/country, source, and linked-client search matches.
  - **CRM-DEF-04:** Lead views/forms call `useClients()` without `{ includeArchived: true }`, hiding archived client labels on linked leads.
  - **CRM-DEF-05:** `FollowUpRow` freezes `initialDate` via `useState`, and `ProposalSection`/`CommunicationHistorySection` lack `key={lead.id}` inside `LeadDetailsDrawerContent`.
  - **CRM-DEF-06 / CRM-SUS-01:** Lead conversion allows submission on any `stage !== 'lost'` and expects `convert_lead` RPC to return a scalar `string` UUID; unverified without `001_initial_schema.sql`.
- **Low-Severity Defects:** Unwired `updateLeadOwner` + raw UUID display (`CRM-DEF-07`), `reports.service.ts` `.slice(0, 10)` date drift vs. `Asia/Kolkata` buckets + stale `ContextDrawer` mock copy (`CRM-DEF-08`), `DataTable` row-click keyboard gap (`CRM-DEF-09`), and unescaped SQL wildcards in duplicate client check (`CRM-DEF-10`).

---

## 3. Dependencies & Blockers Preventing Live Execution

All live authenticated CRUD, RLS, RPC, and browser UI test cases (`CRM-CL-01`–`CRM-NET-01`, `CRM-UI-01`–`CRM-UI-06`) remain **BLOCKED / NOT EXECUTED** until the following prerequisites are resolved:

1. **Approved `001_initial_schema.sql` Migration Location:**
   - Verified absent across `S:\cms-ems` and all Git refs/history on `feature/crm-qa` (`abcaf36`). Needed to verify `clients` columns, RLS policies for all 4 roles, and exact `convert_lead` SQL signature/return type/eligible stages.
2. **Local Cloudflare BFF + Durable Objects Setup (`CRM-ENV-01` — RESOLVED):**
   - Untracked `.dev.vars` is configured locally, `npm run dev:bff` build succeeded, and Wrangler startup logs confirmed both `AUTH_SESSION_STORE` and `AUTH_RATE_LIMIT` (`cms-ems-auth-do`) were `local [connected]`, resolving the local Durable Object connectivity blocker. Note: authenticated session creation/validation still remains blocked until approved test credentials and environment authorization are provided.
3. **Approved Non-Production Test Database:**
   - Dedicated staging/test Supabase database seeded with synthetic non-customer records and `001_initial_schema.sql` applied.
4. **Approved Role-Based Test Accounts & Authorization:**
   - Non-production credentials for all 4 roles (`director`, `system_manager`, `dept_lead`, `employee`) plus explicit approval to execute live authenticated browser/DB tests.

---

## 4. Recommended Next Steps
1. Obtain/confirm the authoritative `001_initial_schema.sql` SQL file and reconcile `CRM-DEF-01`, `CRM-DEF-06`, and `CRM-SUS-01`/`CRM-SUS-02`.
2. Provision approved non-production test database access and 4-role test accounts (`director`, `system_manager`, `dept_lead`, `employee`) for authenticated BFF/RLS execution.
3. Execute the blocked functional, RBAC/RLS, and responsive/accessibility test cases in [CRM_QA_TEST_MATRIX.md](file:///S:/cms-ems/cms-ems/docs/CRM_QA_TEST_MATRIX.md) and [CRM_QA_CHECKLISTS.md](file:///S:/cms-ems/cms-ems/docs/CRM_QA_CHECKLISTS.md) and record live results/screenshots.
4. Triage `CRM-DEF-01`–`CRM-DEF-10` with the team lead before authorizing any implementation fixes.
