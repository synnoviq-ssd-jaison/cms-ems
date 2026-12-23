import { getKolkataTodayString, toKolkataDateString } from '@/modules/reports/utils/reports.utils'
import {
  EMAIL_AUDIT_MODULES,
  type EmailAuditDatePreset,
  type EmailAuditDirection,
  type EmailAuditDirectionFilter,
  type EmailAuditFilters,
  type EmailAuditJsonValue,
  type EmailAuditModule,
  type EmailAuditModuleFilter,
  type EmailAuditRecord,
  type EmailAuditStatusFilter,
  type EmailDeliveryStatus,
} from '@/modules/email-audit/types/email-audit.types'
import type { BadgeVariant } from '@/components/ui/badge'
import type { FilterOption } from '@/components/shared/StatusFilter'

export const EMAIL_AUDIT_MODULE_LABELS: Record<EmailAuditModule, string> = {
  AUTH: 'Auth & User Accounts',
  ATTENDANCE: 'Attendance & Shift Alerts',
  LEAVE: 'Leave Management',
  PROJECTS: 'Projects & Milestones',
  TASKS: 'Tasks Delays & Mistakes',
  CRM: 'CRM Clients & Leads',
  TIME_LOGS: 'Time Logs & Verification',
  FINANCE: 'Finance & Commercial',
  SYSTEM_AUDIT: 'System Audit & Deletions',
}

export const EMAIL_AUDIT_MODULE_FILTER_OPTIONS: readonly FilterOption<EmailAuditModuleFilter>[] = [
  { label: 'All Modules', value: 'all' },
  ...EMAIL_AUDIT_MODULES.map((moduleKey) => ({
    label: EMAIL_AUDIT_MODULE_LABELS[moduleKey],
    value: moduleKey,
  })),
]

export const EMAIL_DELIVERY_STATUS_META: Record<
  EmailDeliveryStatus,
  { label: string; variant: BadgeVariant }
> = {
  sent: { label: 'Sent', variant: 'success' },
  failed: { label: 'Failed', variant: 'destructive' },
  skipped: { label: 'Skipped', variant: 'muted' },
  retrying: { label: 'Retrying', variant: 'warning' },
}

export const EMAIL_AUDIT_STATUS_FILTER_OPTIONS: readonly FilterOption<EmailAuditStatusFilter>[] = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Sent', value: 'sent' },
  { label: 'Failed', value: 'failed' },
  { label: 'Skipped', value: 'skipped' },
  { label: 'Retrying', value: 'retrying' },
]

export const EMAIL_AUDIT_DIRECTION_LABELS: Record<EmailAuditDirection, string> = {
  incoming: 'Incoming',
  outgoing: 'Outgoing',
}

export const EMAIL_AUDIT_DIRECTION_FILTER_OPTIONS: readonly FilterOption<EmailAuditDirectionFilter>[] = [
  { label: 'All', value: 'all' },
  { label: 'Incoming', value: 'incoming' },
  { label: 'Outgoing', value: 'outgoing' },
]

export const EMAIL_AUDIT_DATE_PRESET_OPTIONS: readonly FilterOption<EmailAuditDatePreset>[] = [
  { label: 'All Time', value: 'all' },
  { label: 'Today IST', value: 'today_ist' },
  { label: 'Last 7 Days IST', value: 'last_7_days_ist' },
  { label: 'Custom Date Range', value: 'custom' },
]

function humanizeFallback(value: string | null | undefined, fallback: string): string {
  const cleaned = (value ?? '').trim()
  if (!cleaned) {
    return fallback
  }
  return cleaned
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export function getEmailAuditModuleLabel(moduleKey: string | null | undefined): string {
  const key = (moduleKey ?? '').trim() as EmailAuditModule
  if (key in EMAIL_AUDIT_MODULE_LABELS) {
    return EMAIL_AUDIT_MODULE_LABELS[key]
  }
  return humanizeFallback(moduleKey, 'Unknown Module')
}

export function getEmailDeliveryStatusMeta(
  status: string | null | undefined,
): { label: string; variant: BadgeVariant } {
  const key = (status ?? '').trim().toLowerCase() as EmailDeliveryStatus
  if (key in EMAIL_DELIVERY_STATUS_META) {
    return EMAIL_DELIVERY_STATUS_META[key]
  }
  return {
    label: humanizeFallback(status, 'Unknown'),
    variant: 'outline',
  }
}

export function getEmailAuditDirectionLabel(
  direction: string | null | undefined,
): string {
  const key = (direction ?? '').trim().toLowerCase() as EmailAuditDirection
  if (key in EMAIL_AUDIT_DIRECTION_LABELS) {
    return EMAIL_AUDIT_DIRECTION_LABELS[key]
  }
  return humanizeFallback(direction, 'Unknown')
}

export function isValidIstCalendarDate(value: string | null | undefined): boolean {
  if (!value) {
    return false
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const check = new Date(Date.UTC(year, month - 1, day))
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  )
}

function shiftIstCalendarDate(baseIsoDate: string, deltaDays: number): string {
  const [year, month, day] = baseIsoDate.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays))
  const y = String(utc.getUTCFullYear())
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0')
  const d = String(utc.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function resolveEmailAuditDateBounds(
  preset: EmailAuditDatePreset,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date(),
): { startDate: string | null; endDate: string | null; error: string | null } {
  const todayIst = getKolkataTodayString(now)

  if (preset === 'all') {
    return { startDate: null, endDate: null, error: null }
  }

  if (preset === 'today_ist') {
    return { startDate: todayIst, endDate: todayIst, error: null }
  }

  if (preset === 'last_7_days_ist') {
    // Includes today plus the preceding 6 IST calendar dates (7 days total).
    return {
      startDate: shiftIstCalendarDate(todayIst, -6),
      endDate: todayIst,
      error: null,
    }
  }

  const trimmedStart = customStart?.trim() || null
  const trimmedEnd = customEnd?.trim() || null

  if (trimmedStart && !isValidIstCalendarDate(trimmedStart)) {
    return {
      startDate: null,
      endDate: null,
      error: 'Start date must be a valid IST calendar date (YYYY-MM-DD).',
    }
  }

  if (trimmedEnd && !isValidIstCalendarDate(trimmedEnd)) {
    return {
      startDate: null,
      endDate: null,
      error: 'End date must be a valid IST calendar date (YYYY-MM-DD).',
    }
  }

  if (trimmedStart && trimmedEnd && trimmedStart > trimmedEnd) {
    return {
      startDate: null,
      endDate: null,
      error: 'Start date must be on or before end date.',
    }
  }

  return { startDate: trimmedStart, endDate: trimmedEnd, error: null }
}

const HAS_EXPLICIT_TIMEZONE_REGEX = /(?:Z|[+-]\d{2}:\d{2}|[+-]\d{4})$/i

/**
 * Formats an email audit timestamp in `Asia/Kolkata` (`en-IN`).
 * Example: `21 Dec 2026, 11:15 AM IST`.
 *
 * Refuses to assume UTC for ambiguous timezone-free date-time strings.
 */
export function formatEmailAuditTimestampIst(
  timestamp: string | null | undefined,
): string {
  if (!timestamp) {
    return '—'
  }
  const trimmed = timestamp.trim()
  if (!trimmed) {
    return '—'
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed
  }
  if (!HAS_EXPLICIT_TIMEZONE_REGEX.test(trimmed)) {
    return trimmed
  }
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) {
    return '—'
  }
  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed)

  return `${formatted.replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase())} IST`
}

/**
 * Safely formats arbitrary JSON payload content as indented plain text.
 * Never executes or interprets payload content as HTML or JavaScript, and
 * never logs payload data to the console.
 */
export function formatPayloadJson(
  payload: EmailAuditJsonValue | undefined,
): string {
  if (payload === undefined) {
    return 'null'
  }
  try {
    return JSON.stringify(payload, null, 2)
  } catch {
    return '[Unserializable payload]'
  }
}

export function matchesEmailAuditSearch(
  record: EmailAuditRecord,
  query: string,
): boolean {
  const term = query.trim().toLowerCase()
  if (!term) {
    return true
  }
  if (record.subject.toLowerCase().includes(term)) {
    return true
  }
  if (record.event_type.toLowerCase().includes(term)) {
    return true
  }
  return record.recipients.some((recipient) =>
    recipient.toLowerCase().includes(term),
  )
}

export function sortEmailAuditRecordsNewestFirst(
  records: readonly EmailAuditRecord[],
): EmailAuditRecord[] {
  return [...records].sort((a, b) => {
    const timeA = Date.parse(a.created_at_ist)
    const timeB = Date.parse(b.created_at_ist)
    if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
      return timeB - timeA
    }
    return b.created_at_ist.localeCompare(a.created_at_ist)
  })
}

export function isEmailDispatchRecord(record: EmailAuditRecord): boolean {
  if (record.delivery_status === 'skipped') {
    return false
  }
  if (
    record.payload_json &&
    typeof record.payload_json === 'object' &&
    !Array.isArray(record.payload_json) &&
    (record.payload_json as Record<string, unknown>).free_tier_policy === 'in_app_only'
  ) {
    return false
  }
  if (record.recipients.length === 0) {
    return false
  }
  return true
}

export function filterEmailAuditRecords(
  records: readonly EmailAuditRecord[],
  filters: Partial<EmailAuditFilters>,
  now: Date = new Date(),
): EmailAuditRecord[] {
  const moduleFilter = filters.module ?? 'all'
  const statusFilter = filters.deliveryStatus ?? 'all'
  const directionFilter = filters.direction ?? 'all'
  const datePreset = filters.datePreset ?? 'all'
  const search = filters.search ?? ''

  const dateBounds = resolveEmailAuditDateBounds(
    datePreset,
    filters.startDate,
    filters.endDate,
    now,
  )

  if (dateBounds.error) {
    return []
  }

  const filtered = records.filter((record) => {
    if (moduleFilter !== 'all' && record.module !== moduleFilter) {
      return false
    }
    if (statusFilter !== 'all' && record.delivery_status !== statusFilter) {
      return false
    }
    if (directionFilter !== 'all' && record.direction !== directionFilter) {
      return false
    }
    if (dateBounds.startDate || dateBounds.endDate) {
      const recordDateIst = toKolkataDateString(record.created_at_ist)
      if (!recordDateIst) {
        return false
      }
      if (dateBounds.startDate && recordDateIst < dateBounds.startDate) {
        return false
      }
      if (dateBounds.endDate && recordDateIst > dateBounds.endDate) {
        return false
      }
    }
    if (!matchesEmailAuditSearch(record, search)) {
      return false
    }
    return true
  })

  return sortEmailAuditRecordsNewestFirst(filtered)
}

const EMAIL_FAILURE_DISMISS_KEY_PREFIX = 'cms_ems_email_failure_banner_dismissed'
export const FAILED_AUDIT_EMAILS_ROUTE = '/director/email-audit-logs?status=failed'

/**
 * Builds a sessionStorage dismissal key scoped to the authenticated Director ID
 * and current session expiration timestamp.
 *
 * NOTE: `AuthSession` does not expose an opaque server session ID. Scoping by
 * `userId:expiresAt` prevents cross-Director dismissal inheritance and resets
 * automatically on a new sign-in session with a different `expiresAt`.
 * Stores only `'1'` (no audit records, recipients, payloads, or secrets).
 */
export function getEmailFailureDismissKey(
  viewerId: string | null | undefined,
  sessionExpiresAt: number | null | undefined,
): string | null {
  if (!viewerId) {
    return null
  }
  const sessionScope =
    typeof sessionExpiresAt === 'number' && Number.isFinite(sessionExpiresAt)
      ? String(sessionExpiresAt)
      : 'active'
  return `${EMAIL_FAILURE_DISMISS_KEY_PREFIX}:${viewerId}:${sessionScope}`
}

/**
 * Counts global failed email records strictly where `delivery_status === 'failed'`.
 * Does NOT count `sent`, `skipped`, or `retrying`, and does NOT apply date filtering.
 */
export function countFailedAuditEmails(
  records: readonly EmailAuditRecord[],
): number {
  let count = 0
  for (const record of records) {
    if (record.delivery_status === 'failed' && isEmailDispatchRecord(record)) {
      count += 1
    }
  }
  return count
}
