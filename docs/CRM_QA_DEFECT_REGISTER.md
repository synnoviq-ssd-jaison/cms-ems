# CMS-EMS CRM Module — QA Defect Register

- **Repository:** `S:\cms-ems\cms-ems`
- **Branch:** `feature/crm-qa` (`abcaf36`)
- **Distinction Policy:** All entries below were identified via **static source-code inspection** only. **Zero defects have been reproduced in a live runtime/database session** because the approved `001_initial_schema.sql`, approved non-production test database, and test accounts are still pending.

---

## Summary Table

| Defect ID | Severity | Priority | Classification | Runtime Status | Summary |
|---|---|---|---|---|---|
| **CRM-DEF-01** | **High** | P0 | Source-Code Observation | **Not Reproduced Live** | Client form collects 5 fields not persisted by `clients.service.ts`; Client `StatusFilter` (`Onboarding`/`At Risk`/`Inactive`) broken against DB rows |
| **CRM-DEF-02** | **High** | P0 | Source-Code Observation | **Not Reproduced Live** | `/clients` and `/leads` routes omit `<RoleGuard>` in `router.tsx`, inconsistent with nav/dashboard/reports |
| **CRM-DEF-03** | **Medium** | P1 | Source-Code Observation | **Not Reproduced Live** | Server-side search (`company_name` / `prospect_name,title`) drops valid contact/email/city/source/country/client matches before client filter runs |
| **CRM-DEF-04** | **Medium** | P1 | Source-Code Observation | **Not Reproduced Live** | Leads & Follow-ups omit archived clients (`useClients()` without `{ includeArchived: true }`), losing linked client names |
| **CRM-DEF-05** | **Medium** | P1 | Source-Code Observation | **Not Reproduced Live** | Stale React state in `FollowUpRow` (`initialDate`), `ProposalSection`, and `CommunicationHistorySection` (missing `key={lead.id}`) |
| **CRM-DEF-06** | **Medium** | P1 | Source-Code Observation / Contract Risk | **Not Reproduced Live** | `ConvertLeadDialog` & `LeadDetailsDrawerContent` permit submission for any `stage !== 'lost'` while `mapRpcError` checks `'won'` |
| **CRM-DEF-07** | **Low** | P2 | Source-Code Observation | **Not Reproduced Live** | `updateLeadOwner` exists in `leads.service.ts` but is unwired in `useLeads.ts`/UI; drawers display raw UUIDs for Owner/Actor |
| **CRM-DEF-08** | **Low** | P2 | Source-Code Observation | **Not Reproduced Live** | Cross-module inconsistencies: `reports.service.ts` UTC date slice vs. IST follow-up buckets; stale mock note in `ContextDrawer`; non-role-aware `TopNavbar` quick search |
| **CRM-DEF-09** | **Low** | P2 | Accessibility Observation | **Not Reproduced Live** | `DataTable` attaches `onClick` to `<tr>` without keyboard `tabIndex` / `onKeyDown` support |
| **CRM-DEF-10** | **Low** | P3 | Source-Code Observation | **Not Reproduced Live** | Duplicate client `.ilike('company_name', ...)` check does not escape SQL wildcards (`%`, `_`) |
| **CRM-SUS-01** | **High** | P0 | Suspected Contract Risk | **Unverified (`001_initial_schema.sql` absent)** | `convert_lead` service throws if RPC return value is not a scalar `string` UUID (`typeof data !== 'string'`) |
| **CRM-SUS-02** | **Medium** | P1 | Suspected Contract Risk | **Unverified (`001_initial_schema.sql` absent)** | Exact PostgreSQL RLS policies for `clients`, `leads`, `lead_activities`, and `convert_lead` across all 4 roles are unverified |

---

## Detailed Defect Observations (Source-Code Inspection Only)

### CRM-DEF-01 — Unpersisted Client Form Fields & Broken Status Filter
- **Severity / Priority:** High / P0
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:**
  - [ClientFormDialog.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/ClientFormDialog.tsx#L142-L280) and [clients.schemas.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/schemas/clients.schemas.ts#L5-L19) require `contactPhone`, `industry`, `accountOwner`, `status` (`Active | Onboarding | At Risk | Inactive`), and accept `notes`.
  - [clients.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/clients.service.ts#L23-L40) (`mapRowToClient`), [`createClient`](file:///S:/cms-ems/cms-ems/src/modules/crm/services/clients.service.ts#L101-L110), and [`updateClient`](file:///S:/cms-ems/cms-ems/src/modules/crm/services/clients.service.ts#L142-L151) only query/write `company_name`, `primary_contact`, `email`, `country` (and `owner_id` on insert). `mapRowToClient` hardcodes `status: 'Active'`, `contactPhone: ''`, `industry: ''`, `notes: ''`, `activeProjectsCount: 0`.
- **Expected vs. Observed Code Behavior:**
  - Expected: Form fields should correspond to persisted database columns (or unbacked placeholder fields should not be silently discarded/required).
  - Observed: Entered `contactPhone`, `industry`, `accountOwner` edits, `status`, and `notes` are dropped on save; [ClientsPage.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/pages/ClientsPage.tsx#L287-L293) status filter options `Onboarding`, `At Risk`, and `Inactive` can never match fetched records.
- **Required Verification Step:** Confirm approved `clients` columns in `001_initial_schema.sql` and execute `CRM-CL-03` & `CRM-CL-07`.

### CRM-DEF-02 — Missing `<RoleGuard>` on `/clients` and `/leads` Routes
- **Severity / Priority:** High / P0
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:**
  - [navigation.ts](file:///S:/cms-ems/cms-ems/src/components/layout/navigation.ts#L43-L54), [useDashboardData.ts](file:///S:/cms-ems/cms-ems/src/modules/dashboard/hooks/useDashboardData.ts#L20-L22), and [useReports.ts](file:///S:/cms-ems/cms-ems/src/modules/reports/hooks/useReports.ts#L23) allow CRM access only for `director`, `system_manager`, and `dept_lead` (excluding `employee`).
  - [router.tsx](file:///S:/cms-ems/cms-ems/src/app/router.tsx#L65-L72) places `clients` and `leads` directly under `<ApplicationLayout />` without `<RoleGuard allowedRoles={['director', 'system_manager', 'dept_lead']} />`.
- **Expected vs. Observed Code Behavior:**
  - Expected: Direct URL access to `/clients` or `/leads` by an `employee` should redirect to `/employee` via `RoleGuard`.
  - Observed: Route renders `ClientsPage` / `LeadsPage` and triggers `/rest/v1/clients` and `/rest/v1/leads` requests, relying solely on backend RLS.
- **Required Verification Step:** Execute `CRM-RBAC-02` with an approved `employee` test account.

### CRM-DEF-03 — Server vs. Client Search Mismatch on Clients & Leads
- **Severity / Priority:** Medium / P1
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:**
  - [ClientsPage.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/pages/ClientsPage.tsx#L73-L77) passes `search: searchQuery` to `useClients`, where [clients.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/clients.service.ts#L62-L65) runs `.ilike('company_name', ...)`. Client-side `filteredClients` ([ClientsPage.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/pages/ClientsPage.tsx#L198-L203)) filters on `contactName`, `contactEmail`, `city` only over that subset.
  - [LeadsPage.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/pages/LeadsPage.tsx#L100-L103) passes `search: searchQuery` to `useLeads`, where [leads.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/leads.service.ts#L62-L67) runs `.or('prospect_name.ilike.%...%,title.ilike.%...%')`. Client-side `filteredLeads` ([LeadsPage.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/pages/LeadsPage.tsx#L185-L191)) filters on `linkedClientName`, `source`, `country` only over that subset.
- **Required Verification Step:** Execute `CRM-CL-07` and `CRM-LS-02`.

### CRM-DEF-04 — Archived Clients Omitted from Lead Client Lookups
- **Severity / Priority:** Medium / P1
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:** [LeadsPage.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/pages/LeadsPage.tsx#L104), [LeadFormDialog.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/LeadFormDialog.tsx#L110), [LeadDetailsDrawerContent.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/LeadDetailsDrawerContent.tsx#L43), and [FollowUpManagementSection.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/FollowUpManagementSection.tsx#L222) call `useClients()` without `{ includeArchived: true }`.
- **Required Verification Step:** Execute `CRM-LD-06`.

### CRM-DEF-05 — Stale Local State in `FollowUpRow` and `LeadDetailsDrawerContent` Child Sections
- **Severity / Priority:** Medium / P1
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:**
  - [FollowUpManagementSection.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/FollowUpManagementSection.tsx#L64-L72) freezes `initialDate` with `useState(() => ...)` and `draftAction` with `useState(lead.next_action ?? '')`; clicking `Reschedule` (lines `192-197`) restores `initialDate` instead of current `lead.next_followup_at`.
  - [LeadDetailsDrawerContent.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/LeadDetailsDrawerContent.tsx#L205-L210) mounts `<ProposalSection lead={lead} />` and `<CommunicationHistorySection leadId={lead.id} ... />` without `key={lead.id}`, preserving open form state and status alerts when switching leads inside an open drawer.
- **Required Verification Step:** Execute `CRM-LD-05` and `CRM-FU-04`.

### CRM-DEF-06 — Unverified Lead Conversion Stage Gate (`stage !== 'lost'`)
- **Severity / Priority:** Medium / P1
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:** [LeadDetailsDrawerContent.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/LeadDetailsDrawerContent.tsx#L110) and [ConvertLeadDialog.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/ConvertLeadDialog.tsx#L171) allow conversion for `new`, `contacted`, `qualified`, `proposal`, and `won` (`lead.stage !== 'lost'`), whereas [lead-conversion.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/lead-conversion.service.ts#L40-L42) maps `'won'`-related RPC failures to `'Lead is not eligible for conversion.'`.
- **Required Verification Step:** Inspect `convert_lead` in `001_initial_schema.sql` and execute `CRM-CV-03`.

### CRM-DEF-07 — Unwired `updateLeadOwner` & Raw UUID Identity Display
- **Severity / Priority:** Low / P2
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:** [leads.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/leads.service.ts#L161-L171) defines `updateLeadOwner`, which is absent from [useLeads.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/hooks/useLeads.ts), `LeadFormDialog`, and `LeadDetailsDrawerContent`. Drawers render raw UUIDs in `Owner ID` and `Actor:` labels.

### CRM-DEF-08 — Cross-Module Timezone & Layout Copy Inconsistencies
- **Severity / Priority:** Low / P2
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:**
  - [reports.service.ts](file:///S:/cms-ems/cms-ems/src/modules/reports/services/reports.service.ts#L171-L179) slices `lead.next_followup_at.slice(0, 10)` instead of `Asia/Kolkata` date conversion used in [followups.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/followups.service.ts#L29-L51).
  - [ContextDrawer.tsx](file:///S:/cms-ems/cms-ems/src/components/layout/ContextDrawer.tsx#L20-L27) default fallback text states records are synthetic mock browser-memory data.
  - [TopNavbar.tsx](file:///S:/cms-ems/cms-ems/src/components/layout/TopNavbar.tsx#L87-L96) sends quick searches from non-`/leads` pages to `/clients?q=...` even for `employee` users.

### CRM-DEF-09 — Missing Keyboard Handler on Clickable `DataTable` Rows
- **Severity / Priority:** Low (A11y) / P2
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:** [DataTable.tsx](file:///S:/cms-ems/cms-ems/src/components/shared/DataTable.tsx#L60-L65) binds `onClick` on `<tr>` without `tabIndex` or `onKeyDown` (keyboard users must use cell `View` buttons).

### CRM-DEF-10 — Unescaped SQL Wildcards in Duplicate Client Check
- **Severity / Priority:** Low / P3
- **Reproduction Status:** Observed via source-code inspection — **NOT reproduced in live runtime**.
- **Evidence:** [clients.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/clients.service.ts#L77-L95) uses `.ilike('company_name', normalizedCompany)` where `%` or `_` act as SQL wildcards.

---

## Suspected Contract Risks (Blocked Pending `001_initial_schema.sql`)

- **CRM-SUS-01 (`convert_lead` Return Shape):** [lead-conversion.service.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/lead-conversion.service.ts#L65-L67) requires `typeof data === 'string' && data.length > 0`. If the SQL function returns JSON or `void`, valid conversions will fail client-side.
- **CRM-SUS-02 (RLS Scope Across Roles):** Exact `SELECT` / `INSERT` / `UPDATE` / `RPC EXECUTE` permissions across `director`, `system_manager`, `dept_lead`, and `employee` are unknown without `001_initial_schema.sql` and live multi-role testing.
- **CRM-SUS-03 (Dead / Legacy CRM Files):** Unused files [AddClientDialog.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/components/AddClientDialog.tsx), [crm.mock.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/services/crm.mock.ts), [crm-context.ts](file:///S:/cms-ems/cms-ems/src/modules/crm/hooks/crm-context.ts), and pass-through [CrmProvider.tsx](file:///S:/cms-ems/cms-ems/src/modules/crm/hooks/CrmProvider.tsx) remain exported (`crm.test.ts` ensures runtime UI components do not import `crm.mock` or `useCrmStore`).

---

## Runtime Environment Finding (Observed During `npm run dev:bff` Verification)

- **CRM-ENV-01 — Local Durable Object Connectivity (`AUTH_SESSION_STORE` & `AUTH_RATE_LIMIT`) — RESOLVED:**
  - **Runtime Status:** **RESOLVED** in verified local startup logs (`AUTH_SESSION_STORE` and `AUTH_RATE_LIMIT` both confirmed `local [connected]`).
  - **Evidence:** [wrangler.toml](file:///S:/cms-ems/cms-ems/wrangler.toml#L5-L13) binds `AUTH_SESSION_STORE` (`AuthSessionStore`) and `AUTH_RATE_LIMIT` (`AuthRateLimiter`) to `cms-ems-auth-do` ([workers/auth-session-do/wrangler.toml](file:///S:/cms-ems/cms-ems/workers/auth-session-do/wrangler.toml)). Earlier standalone `npm run dev:bff` logged `Durable Object local [not connected]`; subsequent verified startup logs confirmed both bindings `local [connected]`, `npm run dev:bff` build succeeded, `GET http://localhost:8788/` returned `200 OK`, and `GET http://localhost:8788/api/auth/session` returned the expected unauthenticated `401 UNAUTHORIZED` (`No active session.`, surfaced in PowerShell as a non-2xx `WebException`).
  - **Scope Note:** Resolving DO connectivity does not cover authenticated session tests; live login, CRUD, RLS, and RPC verification remain **BLOCKED** pending approved test credentials and environment authorization.
  - **Related Doc Note:** [DIRECTOR_USER_MANAGEMENT_API.md](file:///S:/cms-ems/cms-ems/docs/DIRECTOR_USER_MANAGEMENT_API.md#L64-L83) still documents legacy direct `supabase.functions.invoke` / `updateUser` calls rather than `/api/supabase/functions/v1/admin-invite-user` and `/api/auth/accept-invite`.
