import {
  bindFetch,
  isValidEmailAddress,
  type AuditModule,
  type EmailAuditEnv,
} from './email-audit'
import type { ActiveUserProfile } from './session'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim())
}

export type EmployeeResolutionErrorCode =
  | 'CONFIG_MISSING'
  | 'INVALID_IDENTIFIER'
  | 'AMBIGUOUS_IDENTIFIER'
  | 'CONFLICTING_IDENTIFIER'
  | 'UNIDENTIFIABLE_TARGET'
  | 'RECORD_NOT_FOUND'
  | 'EMPLOYEE_NOT_FOUND'
  | 'FORBIDDEN'
  | 'EMAIL_MISSING'
  | 'EMAIL_INVALID'
  | 'EMAIL_MISMATCH'
  | 'DB_ERROR'

export type ResolveEmployeeEmailResult =
  | {
      ok: true
      employeeId: string
      employeeEmail: string
      source: 'user_id' | 'employee_id' | 'entity_lookup' | 'session_self'
    }
  | {
      ok: false
      code: EmployeeResolutionErrorCode
      httpStatus: 200 | 403
      reason: string
    }

interface TargetUserRow {
  id: string
  email: string | null
  role: ActiveUserProfile['role']
  department: string | null
  is_active: boolean
}

function getStringField(payload: Record<string, unknown>, key: string): string | null {
  const val = payload[key]
  if (typeof val !== 'string') return null
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed : null
}

const DIRECTOR_ONLY_EVENTS = new Set<string>(['COMMERCIAL_REVIEWED'])

const MANAGER_ONLY_EVENTS = new Set<string>([
  'LEAVE_APPROVED',
  'LEAVE_REJECTED',
  'TIME_LOG_REVIEWED',
  'CLIENT_ONBOARDED',
  'CLIENT_ARCHIVED',
  'CLIENT_RESTORED',
  'LEAD_CONVERTED_TO_PROJECT',
  'LEAD_ARCHIVED',
  'PROJECT_ARCHIVED',
  'PROJECT_RESTORED',
  'TASK_CREATED',
  'TASK_ARCHIVED',
])

/**
 * Mirrors existing CMS-EMS RBAC visibility policy:
 * - Self (actor.id === target.id)
 * - Director / System Manager
 * - Dept Lead scoped to matching non-empty department
 */
export function isAuthorizedForEmployeeAudit(
  actor: Pick<ActiveUserProfile, 'id' | 'role' | 'department' | 'is_active'>,
  target: Pick<TargetUserRow, 'id' | 'department'>,
): boolean {
  if (!actor.is_active) {
    return false
  }
  if (actor.id === target.id) {
    return true
  }
  if (actor.role === 'director' || actor.role === 'system_manager') {
    return true
  }
  if (actor.role === 'dept_lead') {
    const actorDept = actor.department?.trim().toLowerCase() ?? ''
    const targetDept = target.department?.trim().toLowerCase() ?? ''
    return Boolean(actorDept) && actorDept === targetDept
  }
  return false
}

/**
 * Enforces event-specific role authorization in addition to employee visibility scope.
 */
export function isAuthorizedForAuditEvent(
  actor: Pick<ActiveUserProfile, 'id' | 'role' | 'department' | 'is_active'>,
  target: Pick<TargetUserRow, 'id' | 'department'>,
  eventType?: string | null,
): boolean {
  if (!isAuthorizedForEmployeeAudit(actor, target)) {
    return false
  }
  const normalizedEvent = eventType?.trim().toUpperCase() ?? ''
  if (DIRECTOR_ONLY_EVENTS.has(normalizedEvent) && actor.role !== 'director') {
    return false
  }
  if (MANAGER_ONLY_EVENTS.has(normalizedEvent) && actor.role === 'employee') {
    return false
  }
  return true
}

async function serviceQueryRows<T>(params: {
  supabaseUrl: string
  serviceRoleKey: string
  path: string
  fetchFn: typeof fetch
}): Promise<{ ok: true; rows: T[] } | { ok: false }> {
  const { supabaseUrl, serviceRoleKey, path, fetchFn } = params
  try {
    const res = await fetchFn(`${supabaseUrl.replace(/\/+$/, '')}${path}`, {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    })
    if (!res.ok) {
      return { ok: false }
    }
    const data = await res.json().catch(() => null)
    if (!Array.isArray(data)) {
      return { ok: false }
    }
    return { ok: true, rows: data as T[] }
  } catch {
    return { ok: false }
  }
}

interface EntityLookupSpec {
  key: string
  table: string
  ownerColumn: string
  modules: readonly AuditModule[]
}

const ENTITY_LOOKUP_SPECS: readonly EntityLookupSpec[] = [
  { key: 'session_id', table: 'attendance_sessions', ownerColumn: 'user_id', modules: ['ATTENDANCE'] },
  { key: 'leave_id', table: 'leaves', ownerColumn: 'user_id', modules: ['LEAVE'] },
  { key: 'task_id', table: 'tasks', ownerColumn: 'assignee_id', modules: ['TASKS'] },
  { key: 'time_log_id', table: 'time_logs', ownerColumn: 'user_id', modules: ['TIME_LOGS'] },
  { key: 'submission_id', table: 'commercial_submissions', ownerColumn: 'submitter_id', modules: ['FINANCE'] },
  { key: 'project_id', table: 'projects', ownerColumn: 'lead_owner_id', modules: ['PROJECTS', 'SYSTEM_AUDIT', 'FINANCE'] },
  { key: 'client_id', table: 'clients', ownerColumn: 'owner_id', modules: ['CRM', 'SYSTEM_AUDIT'] },
  { key: 'lead_id', table: 'leads', ownerColumn: 'owner_id', modules: ['CRM', 'SYSTEM_AUDIT', 'PROJECTS'] },
]

const SELF_FALLBACK_MODULES: readonly AuditModule[] = ['AUTH', 'ATTENDANCE']

/**
 * Resolves and authorizes the concerned employee's email authoritatively from public.users
 * using the server-side Supabase service-role key.
 *
 * Security guarantees:
 * - Explicit user_id / employee_id / assignee_id can NEVER override a conflicting authoritative entity owner.
 * - Enforces both target-employee RBAC and event-specific role authorization.
 * - Never blindly trusts client-supplied employeeEmail; verifies it against the DB record.
 * - Never substitutes the authenticated caller's email when an event references another employee/entity.
 * - Never leaks service-role keys, SQL, or raw database error text in returned reasons.
 */
export async function resolveAuthorizedEmployeeEmail(params: {
  env: EmailAuditEnv
  actor: Pick<ActiveUserProfile, 'id' | 'role' | 'department' | 'is_active'>
  module: AuditModule
  eventType?: string | null
  payload: Record<string, unknown>
  suppliedEmployeeEmail?: string | null
  fetchFn?: typeof fetch
}): Promise<ResolveEmployeeEmailResult> {
  const { env, actor, module, eventType, payload, suppliedEmployeeEmail } = params
  const safeFetch = bindFetch(params.fetchFn)

  const supabaseUrl = env.SUPABASE_URL?.trim() ?? ''
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? ''
  if (!supabaseUrl || !serviceRoleKey) {
    return {
      ok: false,
      code: 'CONFIG_MISSING',
      httpStatus: 200,
      reason: 'Server database configuration is unavailable for employee email resolution.',
    }
  }

  // 1. Validate all explicit user identifiers supplied in payload and reject conflicts.
  const explicitEntries: Array<{
    key: 'user_id' | 'employee_id' | 'assignee_id'
    value: string
  }> = []

  for (const key of ['user_id', 'employee_id'] as const) {
    const raw = getStringField(payload, key)
    if (!raw) continue
    if (!isValidUuid(raw)) {
      return {
        ok: false,
        code: 'INVALID_IDENTIFIER',
        httpStatus: 200,
        reason: `Invalid ${key} format in audit event payload.`,
      }
    }
    explicitEntries.push({ key, value: raw })
  }

  if (module === 'TASKS') {
    const rawAssigneeId = getStringField(payload, 'assignee_id')
    if (rawAssigneeId) {
      if (!isValidUuid(rawAssigneeId)) {
        return {
          ok: false,
          code: 'INVALID_IDENTIFIER',
          httpStatus: 200,
          reason: 'Invalid assignee_id format in audit event payload.',
        }
      }
      explicitEntries.push({ key: 'assignee_id', value: rawAssigneeId })
    }
  }

  const distinctExplicitIds = new Set(explicitEntries.map((entry) => entry.value.toLowerCase()))
  if (distinctExplicitIds.size > 1) {
    return {
      ok: false,
      code: 'AMBIGUOUS_IDENTIFIER',
      httpStatus: 200,
      reason: 'Conflicting employee identifiers in audit event payload.',
    }
  }

  const explicitTargetId = explicitEntries[0]?.value ?? null
  const explicitSource: 'user_id' | 'employee_id' | 'entity_lookup' =
    explicitEntries[0]?.key === 'user_id'
      ? 'user_id'
      : explicitEntries[0]?.key === 'employee_id'
        ? 'employee_id'
        : 'entity_lookup'

  // 2. Always resolve authoritative entity owner when an entity identifier is present,
  //    even if an explicit user_id / employee_id / assignee_id was supplied.
  let authoritativeOwnerId: string | null = null
  const matchingSpec = ENTITY_LOOKUP_SPECS.find(
    (spec) => spec.modules.includes(module) && getStringField(payload, spec.key) !== null,
  )
  if (matchingSpec) {
    const entityId = getStringField(payload, matchingSpec.key)!
    if (!isValidUuid(entityId)) {
      return {
        ok: false,
        code: 'INVALID_IDENTIFIER',
        httpStatus: 200,
        reason: `Invalid ${matchingSpec.key} format in audit event payload.`,
      }
    }
    const entityQuery = await serviceQueryRows<Record<string, unknown>>({
      supabaseUrl,
      serviceRoleKey,
      path: `/rest/v1/${matchingSpec.table}?id=eq.${encodeURIComponent(entityId)}&select=${encodeURIComponent(matchingSpec.ownerColumn)}`,
      fetchFn: safeFetch,
    })
    if (!entityQuery.ok) {
      return {
        ok: false,
        code: 'DB_ERROR',
        httpStatus: 200,
        reason: 'Database lookup failed while resolving the audit event entity owner.',
      }
    }
    const ownerId = entityQuery.rows[0]?.[matchingSpec.ownerColumn]
    if (!isValidUuid(ownerId)) {
      return {
        ok: false,
        code: 'RECORD_NOT_FOUND',
        httpStatus: 200,
        reason: 'Concerned employee could not be found for the referenced audit record.',
      }
    }
    authoritativeOwnerId = ownerId
  }

  // 3. Reject any explicit user/employee/assignee ID that conflicts with the DB entity owner.
  if (
    explicitTargetId &&
    authoritativeOwnerId &&
    explicitTargetId.toLowerCase() !== authoritativeOwnerId.toLowerCase()
  ) {
    return {
      ok: false,
      code: 'CONFLICTING_IDENTIFIER',
      httpStatus: 200,
      reason: 'Supplied employee identifier conflicts with the authoritative entity owner.',
    }
  }

  let targetUserId: string | null = authoritativeOwnerId ?? explicitTargetId
  let source: 'user_id' | 'employee_id' | 'entity_lookup' | 'session_self' =
    authoritativeOwnerId ? 'entity_lookup' : explicitSource

  // 4. Allow authenticated session fallback strictly for self-related modules with no target identifier.
  if (!targetUserId) {
    if (SELF_FALLBACK_MODULES.includes(module)) {
      targetUserId = actor.id
      source = 'session_self'
    } else {
      return {
        ok: false,
        code: 'UNIDENTIFIABLE_TARGET',
        httpStatus: 200,
        reason: 'Unable to determine the concerned employee from the audit event payload.',
      }
    }
  }

  // 5. Fetch authoritative employee record from public.users via service role.
  const userQuery = await serviceQueryRows<TargetUserRow>({
    supabaseUrl,
    serviceRoleKey,
    path: `/rest/v1/users?id=eq.${encodeURIComponent(targetUserId)}&select=id,email,role,department,is_active`,
    fetchFn: safeFetch,
  })
  if (!userQuery.ok) {
    return {
      ok: false,
      code: 'DB_ERROR',
      httpStatus: 200,
      reason: 'Database lookup failed while retrieving the concerned employee email.',
    }
  }

  const targetUser = userQuery.rows[0]
  if (!targetUser) {
    return {
      ok: false,
      code: 'EMPLOYEE_NOT_FOUND',
      httpStatus: 200,
      reason: 'Concerned employee record was not found.',
    }
  }

  // 6. Enforce target-employee RBAC AND event-specific authorization before returning any email.
  if (!isAuthorizedForAuditEvent(actor, targetUser, eventType)) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      httpStatus: 403,
      reason: 'Caller is not authorized to emit this audit event for the specified employee.',
    }
  }

  // 7. Validate authoritative database email.
  const dbEmail = typeof targetUser.email === 'string' ? targetUser.email.trim().toLowerCase() : ''
  if (!dbEmail) {
    return {
      ok: false,
      code: 'EMAIL_MISSING',
      httpStatus: 200,
      reason: 'Concerned employee email is missing in the employee record.',
    }
  }
  if (!isValidEmailAddress(dbEmail)) {
    return {
      ok: false,
      code: 'EMAIL_INVALID',
      httpStatus: 200,
      reason: 'Concerned employee email in the employee record is invalid.',
    }
  }

  // 8. Never blindly trust a client-supplied email; verify it matches the DB record.
  if (typeof suppliedEmployeeEmail === 'string' && suppliedEmployeeEmail.trim().length > 0) {
    const normalizedSupplied = suppliedEmployeeEmail.trim().toLowerCase()
    if (!isValidEmailAddress(normalizedSupplied) || normalizedSupplied !== dbEmail) {
      return {
        ok: false,
        code: 'EMAIL_MISMATCH',
        httpStatus: 200,
        reason: 'Supplied employee email does not match the authorized employee database record.',
      }
    }
  }

  return {
    ok: true,
    employeeId: targetUser.id,
    employeeEmail: dbEmail,
    source,
  }
}
