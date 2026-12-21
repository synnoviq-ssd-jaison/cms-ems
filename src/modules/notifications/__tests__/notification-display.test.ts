import { describe, expect, it } from 'vitest'
import {
  formatNotificationTimestampIst,
  getNotificationDisplayMeta,
  resolveNotificationLinkPath,
  type ConfirmedNotificationEventType,
} from '@/modules/notifications/utils/notification-display'

const CONFIRMED_EVENTS: readonly ConfirmedNotificationEventType[] = [
  'MISSED_LOGIN',
  'OVER_BREAK',
  'MISSED_RELOGIN',
  'MISSED_LOGOUT',
  'OVERDUE_TASK',
  'MISSED_CLIENT_FOLLOWUP',
  'LEAVE_APPLIED',
  'LEAVE_APPROVED',
  'LEAVE_REJECTED',
  'AUTHORIZED_PAUSE',
]

describe('notification display metadata', () => {
  it('maps all ten confirmed event types and provides fallback for unknown events', () => {
    for (const eventType of CONFIRMED_EVENTS) {
      const meta = getNotificationDisplayMeta(eventType)
      expect(meta.label).toBeTruthy()
      expect(meta.category).not.toBe('General')
    }

    const legacy = getNotificationDisplayMeta('task_assigned')
    expect(legacy.category).toBe('General')
    expect(legacy.label).toBe('Task Assigned')
  })
})

describe('IST notification timestamp formatting', () => {
  it('formats explicit timezone timestamps in Asia/Kolkata with AM/PM IST', () => {
    const formatted = formatNotificationTimestampIst('2026-12-21T06:05:00Z')
    expect(formatted).toContain('21 Dec 2026')
    expect(formatted).toContain('11:35 AM IST')
  })

  it('does not guess UTC for ambiguous timezone-free strings', () => {
    expect(formatNotificationTimestampIst('2026-12-21T11:35:00')).toBe('2026-12-21T11:35:00')
    expect(formatNotificationTimestampIst(null)).toBe('—')
  })
})

describe('notification internal navigation validation', () => {
  const director = { id: 'dir-1', role: 'director' as const, department: 'Mgmt', is_active: true }
  const lead = { id: 'lead-1', role: 'dept_lead' as const, department: 'Engineering', is_active: true }
  const leadNoDept = { id: 'lead-2', role: 'dept_lead' as const, department: '', is_active: true }
  const employee = { id: 'emp-1', role: 'employee' as const, department: 'Engineering', is_active: true }

  it('rejects external, protocol-relative, and javascript URLs', () => {
    expect(resolveNotificationLinkPath('https://evil.example', director)).toBeNull()
    expect(resolveNotificationLinkPath('//evil.example/path', director)).toBeNull()
    expect(resolveNotificationLinkPath('javascript:alert(1)', director)).toBeNull()
    expect(resolveNotificationLinkPath('/nonexistent-route', director)).toBeNull()
  })

  it('falls back /leads/:leadId to /leads for leadership and blocks employee', () => {
    expect(resolveNotificationLinkPath('/leads/lead-99', director)).toBe('/leads')
    expect(resolveNotificationLinkPath('/leads/lead-99', employee)).toBeNull()
    expect(resolveNotificationLinkPath('/tasks/task-42', employee)).toBe('/tasks/task-42')
  })

  it('enforces attendance profile tab role checks', () => {
    expect(resolveNotificationLinkPath('/employees/emp-1?tab=attendance', employee)).toBe(
      '/employees/emp-1?tab=attendance',
    )
    expect(resolveNotificationLinkPath('/employees/emp-2?tab=attendance', employee)).toBeNull()
    expect(resolveNotificationLinkPath('/employees/emp-2?tab=attendance', director)).toBe(
      '/employees/emp-2?tab=attendance',
    )
    expect(resolveNotificationLinkPath('/employees/emp-2?tab=attendance', lead)).toBe(
      '/employees/emp-2?tab=attendance',
    )
    expect(resolveNotificationLinkPath('/employees/emp-2?tab=attendance', leadNoDept)).toBeNull()
  })
})
