import type { BadgeVariant } from '@/components/ui/badge'
import type { UserProfile } from '@/modules/auth'
import { canViewEmployeeAttendance } from '@/modules/attendance/utils/attendance.permissions'

export type ConfirmedNotificationEventType =
  | 'MISSED_LOGIN'
  | 'OVER_BREAK'
  | 'MISSED_RELOGIN'
  | 'MISSED_LOGOUT'
  | 'OVERDUE_TASK'
  | 'MISSED_CLIENT_FOLLOWUP'
  | 'LEAVE_APPLIED'
  | 'LEAVE_APPROVED'
  | 'LEAVE_REJECTED'
  | 'AUTHORIZED_PAUSE'

export type NotificationCategory =
  | 'Attendance'
  | 'Shift Delay'
  | 'Task Delay'
  | 'CRM Follow-up'
  | 'Leave Management'
  | 'General'

export type NotificationIconName =
  | 'clock-alert'
  | 'coffee'
  | 'log-in'
  | 'log-out'
  | 'clipboard-list'
  | 'target'
  | 'calendar-plus'
  | 'calendar-check'
  | 'calendar-x'
  | 'pause-circle'
  | 'bell'

/**
 * Presentation-only visual importance indicator.
 * Does NOT represent a fabricated backend severity field.
 */
export type NotificationVisualImportance = 'high' | 'medium' | 'normal'

export interface NotificationDisplayMeta {
  label: string
  category: NotificationCategory
  badgeVariant: BadgeVariant
  icon: NotificationIconName
  visualImportance: NotificationVisualImportance
  isOperationalDelay: boolean
}

const CONFIRMED_EVENT_DISPLAY_MAP: Record<
  ConfirmedNotificationEventType,
  NotificationDisplayMeta
> = {
  MISSED_LOGIN: {
    label: 'Missed Login',
    category: 'Shift Delay',
    badgeVariant: 'destructive',
    icon: 'log-in',
    visualImportance: 'high',
    isOperationalDelay: true,
  },
  OVER_BREAK: {
    label: 'Over Break',
    category: 'Shift Delay',
    badgeVariant: 'warning',
    icon: 'coffee',
    visualImportance: 'high',
    isOperationalDelay: true,
  },
  MISSED_RELOGIN: {
    label: 'Missed Relogin',
    category: 'Shift Delay',
    badgeVariant: 'warning',
    icon: 'clock-alert',
    visualImportance: 'high',
    isOperationalDelay: true,
  },
  MISSED_LOGOUT: {
    label: 'Missed Logout',
    category: 'Shift Delay',
    badgeVariant: 'warning',
    icon: 'log-out',
    visualImportance: 'high',
    isOperationalDelay: true,
  },
  OVERDUE_TASK: {
    label: 'Overdue Task',
    category: 'Task Delay',
    badgeVariant: 'destructive',
    icon: 'clipboard-list',
    visualImportance: 'high',
    isOperationalDelay: true,
  },
  MISSED_CLIENT_FOLLOWUP: {
    label: 'Missed Client Follow-up',
    category: 'CRM Follow-up',
    badgeVariant: 'warning',
    icon: 'target',
    visualImportance: 'high',
    isOperationalDelay: true,
  },
  LEAVE_APPLIED: {
    label: 'Leave Applied',
    category: 'Leave Management',
    badgeVariant: 'info',
    icon: 'calendar-plus',
    visualImportance: 'medium',
    isOperationalDelay: false,
  },
  LEAVE_APPROVED: {
    label: 'Leave Approved',
    category: 'Leave Management',
    badgeVariant: 'success',
    icon: 'calendar-check',
    visualImportance: 'normal',
    isOperationalDelay: false,
  },
  LEAVE_REJECTED: {
    label: 'Leave Rejected',
    category: 'Leave Management',
    badgeVariant: 'destructive',
    icon: 'calendar-x',
    visualImportance: 'medium',
    isOperationalDelay: false,
  },
  AUTHORIZED_PAUSE: {
    label: 'Authorized Pause',
    category: 'Attendance',
    badgeVariant: 'info',
    icon: 'pause-circle',
    visualImportance: 'normal',
    isOperationalDelay: false,
  },
}

const DEFAULT_DISPLAY_META: NotificationDisplayMeta = {
  label: 'Notification',
  category: 'General',
  badgeVariant: 'outline',
  icon: 'bell',
  visualImportance: 'normal',
  isOperationalDelay: false,
}

function formatFallbackEventLabel(eventType: string | null | undefined): string {
  const cleaned = (eventType ?? '').trim()
  if (!cleaned) {
    return DEFAULT_DISPLAY_META.label
  }
  return cleaned
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

/**
 * Resolves display metadata for confirmed uppercase event types while keeping
 * existing lowercase or future/unknown event types visible through a safe fallback.
 */
export function getNotificationDisplayMeta(
  eventType: string | null | undefined,
): NotificationDisplayMeta {
  const key = (eventType ?? '').trim() as ConfirmedNotificationEventType
  if (key in CONFIRMED_EVENT_DISPLAY_MAP) {
    return CONFIRMED_EVENT_DISPLAY_MAP[key]
  }
  return {
    ...DEFAULT_DISPLAY_META,
    label: formatFallbackEventLabel(eventType),
  }
}

const HAS_EXPLICIT_TIMEZONE_REGEX = /(?:Z|[+-]\d{2}:\d{2}|[+-]\d{4})$/i

/**
 * Formats an ISO timestamp with explicit timezone offset in `Asia/Kolkata` (`en-IN`).
 * Example output: `21 Dec 2026, 11:35 AM IST`.
 *
 * Ambiguous timezone-free timestamps are NOT assumed to be UTC; they are returned
 * safely without conversion so the user is never shown a shifted time.
 */
export function formatNotificationTimestampIst(
  timestamp: string | null | undefined,
): string {
  if (!timestamp) {
    return '—'
  }
  const trimmed = timestamp.trim()
  if (!trimmed) {
    return '—'
  }

  // Date-only value: return directly without introducing UTC conversion.
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed
  }

  // Refuse to guess timezone for ambiguous timezone-free date-time strings.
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

  // Normalize am/pm casing from en-IN output consistently to uppercase AM/PM.
  const normalized = formatted.replace(/\b(am|pm)\b/gi, (match) =>
    match.toUpperCase(),
  )
  return `${normalized} IST`
}

type NotificationViewer =
  | Pick<UserProfile, 'id' | 'role' | 'department' | 'is_active'>
  | null
  | undefined

const LEADERSHIP_ROLES = new Set(['director', 'system_manager', 'dept_lead'])

function hasControlCharacters(raw: string): boolean {
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) {
      return true
    }
  }
  return false
}

function isUnsafeOrExternalPath(raw: string): boolean {
  if (!raw.startsWith('/') || raw.startsWith('//')) {
    return true
  }
  if (hasControlCharacters(raw)) {
    return true
  }
  const lower = raw.toLowerCase()
  if (
    lower.includes('javascript:') ||
    lower.includes('data:') ||
    lower.includes('vbscript:')
  ) {
    return true
  }
  return false
}

/**
 * Validates and resolves an internal `link_path` from a backend notification
 * against actual verified routes in `src/app/router.tsx` and the viewer's role.
 *
 * - Rejects external URLs, `javascript:` URLs, protocol-relative URLs, and malformed paths.
 * - Falls back `/leads/:leadId` to `/leads` (because no `/leads/:id` detail route exists).
 * - Never invents entity IDs from titles or descriptions.
 * - Returns `null` when no valid or authorized destination exists.
 */
export function resolveNotificationLinkPath(
  linkPath: string | null | undefined,
  viewer: NotificationViewer,
): string | null {
  if (!linkPath || !viewer || !viewer.is_active) {
    return null
  }
  const trimmed = linkPath.trim()
  if (!trimmed || isUnsafeOrExternalPath(trimmed)) {
    return null
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed, 'https://cms-ems.internal')
  } catch {
    return null
  }

  if (parsed.origin !== 'https://cms-ems.internal') {
    return null
  }

  const pathname = parsed.pathname
  const search = parsed.search
  const isLeadership = LEADERSHIP_ROLES.has(viewer.role)

  // Employee attendance profile route: `/employees/:userId?tab=attendance`
  const employeeProfileMatch = /^\/employees\/([^/]+)$/.exec(pathname)
  if (employeeProfileMatch) {
    const targetUserId = decodeURIComponent(employeeProfileMatch[1]).trim()
    if (!targetUserId) {
      return null
    }
    const wantsAttendanceTab = parsed.searchParams.get('tab') === 'attendance'
    if (wantsAttendanceTab) {
      // Allow directors/system managers, self, and dept leads with an assigned
      // department (EmployeeProfilePage further enforces same-department match).
      const allowedCandidate =
        canViewEmployeeAttendance(viewer, { id: targetUserId }) ||
        (viewer.role === 'dept_lead' && Boolean(viewer.department?.trim()))
      if (!allowedCandidate) {
        return null
      }
    }
    return `${pathname}${search}`
  }

  // Employee leave history route
  if (/^\/employees\/[^/]+\/leaves$/.test(pathname)) {
    return `${pathname}${search}`
  }

  // Lead detail route does not exist in router.tsx — fall back to `/leads` for leadership.
  if (/^\/leads\/[^/]+$/.test(pathname)) {
    return isLeadership ? '/leads' : null
  }

  // Task detail route exists for all authenticated users.
  if (/^\/tasks\/[^/]+$/.test(pathname)) {
    return `${pathname}${search}`
  }

  // Project detail route exists for all authenticated users.
  if (/^\/projects\/[^/]+$/.test(pathname)) {
    return `${pathname}${search}`
  }

  // Director-only routes
  if (
    pathname === '/director' ||
    pathname === '/director/users' ||
    pathname === '/director/finance' ||
    pathname === '/director/commercial-submissions'
  ) {
    return viewer.role === 'director' ? `${pathname}${search}` : null
  }

  // Leadership routes (`director`, `system_manager`, `dept_lead`)
  if (
    pathname === '/clients' ||
    pathname === '/leads' ||
    pathname === '/tasks' ||
    pathname === '/time-logs' ||
    pathname === '/leave-approvals' ||
    pathname === '/director/attendance'
  ) {
    return isLeadership ? `${pathname}${search}` : null
  }

  // Non-director commercial submissions route
  if (pathname === '/my-commercial-submissions') {
    return viewer.role !== 'director' ? `${pathname}${search}` : null
  }

  // Routes accessible to all active authenticated roles
  if (
    pathname === '/' ||
    pathname === '/projects' ||
    pathname === '/my-tasks' ||
    pathname === '/my-time-logs' ||
    pathname === '/reports' ||
    pathname === '/employees' ||
    pathname === '/leaves'
  ) {
    return `${pathname}${search}`
  }

  return null
}
