# CMS-EMS CRM Module — Regression, Responsive UI & Accessibility Checklists

- **Repository:** `S:\cms-ems\cms-ems`
- **Branch:** `feature/crm-qa` (`abcaf36`)
- **Note:** Automated checks reflect actual `abcaf36` runs. All live browser viewport, interactive keyboard/screen-reader, and authenticated cross-module tests remain **`NOT EXECUTED`** / **`BLOCKED`** pending runtime approval.

---

## 1. Regression Checklist (CRM & Affected Modules)

### A. Automated Suite Baseline (Executed on `abcaf36`)
- [x] **PASS** — `src/modules/crm/__tests__/crm.test.ts` (`4/4` tests: calendar date validation, approved 6 lead stages without `Negotiation`, real hook wiring without `crm.mock` / `useCrmStore`, `ConvertLeadDialog` required fields)
- [x] **PASS** — `src/modules/crm/__tests__/clients.test.ts` (`4/4` mocked service/schema tests: `clientFormSchema`, `listClients`, `createClient`, duplicate company error, `updateClient`, `archiveClient`)
- [x] **PASS** — `src/modules/crm/__tests__/leads.test.ts` (`3/3` mocked service/schema tests: `leadStageSchema`, `createLeadSchema`, `listLeads`, `createLead`, `updateLead`, `updateLeadStage`, `archiveLead`, error handling)
- [x] **PASS** — `src/modules/crm/__tests__/lead-activities-followups.test.ts` (`4/4` tests: activity schema, mocked `listLeadActivities` / `createLeadActivity`, `Asia/Kolkata` follow-up buckets excluding `won`/`lost`)
- [x] **PASS** — `src/modules/crm/__tests__/lead-conversion.test.ts` (`3/3` mocked RPC tests: IST target date >= today, `convert_lead` exact params, error code mapping)
- [x] **PASS** — `src/modules/reports/__tests__/reports.test.ts` (`9/9` unit tests: CRM conversion rate & follow-ups, role category gating, CSV formula sanitization, empty datasets)
- [x] **PASS** — `src/modules/dashboard/__tests__/dashboard.test.ts` (`4/4` tests: role-based quick actions excluding CRM for `employee`)
- [x] **PASS** — `src/components/layout/__tests__/navigation.test.ts` (`4/4` tests: sidebar nav visibility across `director`, `system_manager`, `dept_lead`, `employee`)
- [x] **PASS** — `functions/__tests__/bff-auth.test.ts` (`3/3` tests: session cookie security flags, CSRF origin checks, proxy path allowlist incl. `/rest/v1/rpc/convert_lead`)
- [x] **PASS** — `src/modules/auth/__tests__/auth.test.ts` (`8/8` tests) & `src/modules/projects/__tests__/projects.test.ts` (`4/4` tests)
- [x] **PASS** — `npm run lint` (`0` errors; `7` pre-existing warnings, `0` in `src/modules/crm/`) and `npm run build` (`tsc -b && vite build`, `2699` modules, `3.86s`)
- [x] **PASS (Runtime Unauthenticated)** — `npm run dev:bff` build succeeded; Wrangler logs confirmed `AUTH_SESSION_STORE` & `AUTH_RATE_LIMIT` both `local [connected]`; `GET http://localhost:8788/` returned `200 OK`; `GET http://localhost:8788/api/auth/session` returned expected unauthenticated `401 UNAUTHORIZED` (`No active session.`, surfaced by PowerShell as a non-2xx `WebException` — not an authenticated-session pass); `GET /api/supabase/rest/v1/clients -> 401`, `GET /api/supabase/auth/v1/admin/users -> 403 FORBIDDEN_PATH`

### B. Live Cross-Module Integration Regression (Pending Runtime)
- [x] **RESOLVED (Local Infrastructure)** — Companion DO worker bindings (`AUTH_SESSION_STORE` and `AUTH_RATE_LIMIT`, `cms-ems-auth-do`) verified `local [connected]` in Wrangler startup logs *(authenticated login/session flows remain `BLOCKED` pending test credentials)*
- [ ] **BLOCKED** — `ClientsPage` <-> `LeadsPage` deep links (`/leads?q=<companyName>` and `/clients?q=<companyName>`) preserve filter state and show accurate records
- [ ] **BLOCKED** — `convert_lead` cache invalidation (`['leads']`, `['leads', 'detail', id]`, `['clients']`, `['projects']`) updates `/projects` immediately without page reload
- [ ] **BLOCKED** — `DashboardPage` (`/`) CRM summary cards (`Active Clients`, `Total Leads`, `Follow-ups Due`) match `/leads` and `/reports` for `director`/`system_manager`/`dept_lead`, and stay hidden for `employee`
- [ ] **BLOCKED** — Auth sign-out clears TanStack Query cache (`queryClient.clear()`) so subsequent sign-in by a lower-privileged role does not read stale CRM cache
- [ ] **BLOCKED** — Core non-CRM modules (`Projects`, `Tasks`, `Time Logs`, `Employees`, `Leaves`, `Finance`, `Commercial Submissions`) remain unaffected during CRM mutations

---

## 2. Responsive UI Checklist (`NOT EXECUTED` in Live Browser)

> Static layout inspection verified responsive Tailwind classes (`lg:`/`xl:` breakpoints, `overflow-x-auto` in [table.tsx](file:///S:/cms-ems/cms-ems/src/components/ui/table.tsx#L9), responsive dialog width `w-[calc(100%-2rem)]`). Interactive visual verification across viewports is **NOT EXECUTED**.

### Desktop (`1440×900` / `1280×800`)
- [ ] **NOT EXECUTED** — Persistent left `Sidebar` (`w-60`), `TopNavbar`, main container (`max-w-6xl`), and sticky right `ContextDrawer` (`xl:w-96`) render cleanly with zero horizontal page overflow
- [ ] **NOT EXECUTED** — `ClientsPage` (6 columns) and `LeadsPage` (7 columns) remain readable; long names truncate cleanly without overlapping action buttons
- [ ] **NOT EXECUTED** — `CrmDashboardSection` summary cards render in 3-column grid (`xl:grid-cols-3`) and stage progress bars align cleanly

### Laptop (`1024×768`)
- [ ] **NOT EXECUTED** — Persistent `Sidebar` visible (`lg:block`), while `ContextDrawer` slides over with backdrop (`xl:hidden`) without squeezing table columns
- [ ] **NOT EXECUTED** — `LeadsPage` filter bar (`SearchInput`, `Stage` select, `Follow-up` select, `Reset`) and tabs (`Leads Pipeline`, `Follow-ups`, `CRM Dashboard`) wrap without clipped buttons

### Tablet (`768×1024`)
- [ ] **NOT EXECUTED** — `Sidebar` collapses into mobile toggle menu (`lg:hidden`); hamburger button opens/closes drawer smoothly
- [ ] **NOT EXECUTED** — Clients & Leads tables scroll horizontally inside `Table` (`overflow-x-auto`) while header/filters stay fixed width
- [ ] **NOT EXECUTED** — `ClientFormDialog` (`max-w-xl`) and `LeadFormDialog` (`max-w-2xl`) render 2-column grids comfortably within `max-h-[90vh]`

### Mobile (`375×812`)
- [ ] **NOT EXECUTED** — `Sidebar` and `ContextDrawer` slide-overs do not overflow `100vw` (`max-w-[80vw]` / `max-w-sm`) and close on backdrop tap
- [ ] **NOT EXECUTED** — `ClientFormDialog`, `LeadFormDialog`, and `ConvertLeadDialog` collapse to single-column layout (`grid-cols-1`) with stacked footer buttons (`flex-col-reverse`)
- [ ] **NOT EXECUTED** — `FollowUpRow` in `FollowUpManagementSection` stacks cleanly (`flex-col sm:flex-row`) and inline `Reschedule` inputs wrap without clipping `Save`/`Cancel`
- [ ] **NOT EXECUTED** — `TopNavbar` quick-search visibility (`hidden md:block`) and compact profile button remain usable without overlapping page title

---

## 3. Accessibility (a11y) Checklist (`NOT EXECUTED` in Live Browser)

> Static code inspection verified `<FormField>` `<label htmlFor>`, `aria-invalid`, `aria-busy`, `role="alert"`, `role="status"` + `aria-live="polite"`, `@base-ui/react/dialog`, and Escape listeners. Live assistive/keyboard execution is **NOT EXECUTED**.

### Keyboard Navigation & Focus Management
- [ ] **NOT EXECUTED** — Logical `Tab` / `Shift+Tab` order across `TopNavbar`, `Sidebar`, page tabs, filters, table controls, dialogs, and drawer
- [ ] **NOT EXECUTED** — Visible `:focus-visible` outlines on buttons, links, inputs, `<Select>`, and inline clear (`X`) buttons
- [ ] **NOT EXECUTED** — `Escape` key closes `Dialog`, `ConfirmDialog`, `ContextDrawer`, `TopNavbar` popovers, and mobile `Sidebar`
- [ ] **NOT EXECUTED** — Focus returns cleanly after closing dialogs/drawers; verify `CRM-DEF-09` (`DataTable` `<tr>` row click vs. `View` button accessibility)

### Semantics, ARIA & Screen Reader Feedback
- [ ] **NOT EXECUTED** — Unique `id` and `<label htmlFor>` association on every input in `ClientFormDialog`, `LeadFormDialog`, `ConvertLeadDialog`, `ProposalSection`, `CommunicationHistorySection`, and `FollowUpRow`
- [ ] **NOT EXECUTED** — Inline validation alerts (`role="alert"`) and `aria-invalid="true"` announce properly when invalid values are submitted
- [ ] **NOT EXECUTED** — Success/feedback banners (`role="status"`, `aria-live="polite"`) and `aria-busy` on pending forms announce state changes cleanly
- [ ] **NOT EXECUTED** — Table `<caption className="sr-only">` (`DataTable`) and `<main id="main-content">` / `<nav>` / `<aside>` landmarks validate cleanly

### Contrast & Error States
- [ ] **NOT EXECUTED** — Contrast check on `StatusBadge`, `Badge` (`destructive`, `warning`, `info`, `muted`), disabled buttons, and `emerald-*` / `destructive` alerts in light and dark modes
- [ ] **NOT EXECUTED** — Zero unexpected browser console errors or warnings during keyboard and mouse interactions
