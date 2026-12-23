import { describe, expect, it } from 'vitest'
import {
  EMAIL_AUDIT_MODULES,
  type EmailAuditRecord,
} from '@/modules/email-audit/types/email-audit.types'
import {
  assertDirectorEmailAuditAccess,
  canAccessEmailAuditLogs,
} from '@/modules/email-audit/services/email-audit.service'
import {
  EMAIL_AUDIT_MODULE_LABELS,
  countFailedAuditEmails,
  filterEmailAuditRecords,
  formatPayloadJson,
  getEmailAuditModuleLabel,
  getEmailDeliveryStatusMeta,
  getEmailFailureDismissKey,
  isEmailDispatchRecord,
  resolveEmailAuditDateBounds,
} from '@/modules/email-audit/utils/email-audit.utils'

function makeAuditRecord(
  overrides: Partial<EmailAuditRecord> = {},
): EmailAuditRecord {
  return {
    id: 'aud-1',
    direction: 'outgoing',
    module: 'LEAVE',
    event_type: 'LEAVE_REJECTED',
    actor_email: 'director@example.com',
    recipients: ['emp1@example.com', 'ops@example.com'],
    subject: '[SYNNOVIQ-RECORD] [LEAVE] [LEAVE_REJECTED] [2026-12-21 11:15 IST] EMP-01',
    payload_json: { nested: { items: [1, null, true] } },
    provider_msg_id: 're_123',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: '2026-12-21T11:15:00+05:30',
    ...overrides,
  }
}

describe('email audit authorization and metadata', () => {
  it('permits active directors only', () => {
    expect(canAccessEmailAuditLogs({ id: 'd1', role: 'director', is_active: true })).toBe(true)
    expect(canAccessEmailAuditLogs({ id: 'd2', role: 'director', is_active: false })).toBe(false)
    expect(canAccessEmailAuditLogs({ id: 'm1', role: 'system_manager', is_active: true })).toBe(false)
    expect(canAccessEmailAuditLogs({ id: 'l1', role: 'dept_lead', is_active: true })).toBe(false)
    expect(canAccessEmailAuditLogs({ id: 'e1', role: 'employee', is_active: true })).toBe(false)
    expect(() =>
      assertDirectorEmailAuditAccess({ id: 'm1', role: 'system_manager', is_active: true }),
    ).toThrow()
  })

  it('maps all nine confirmed modules and handles unknown values safely', () => {
    expect(EMAIL_AUDIT_MODULES).toHaveLength(9)
    for (const key of EMAIL_AUDIT_MODULES) {
      expect(EMAIL_AUDIT_MODULE_LABELS[key]).toBeTruthy()
      expect(getEmailAuditModuleLabel(key)).toBe(EMAIL_AUDIT_MODULE_LABELS[key])
    }
    expect(getEmailAuditModuleLabel('FUTURE_MODULE')).toBe('Future Module')
    expect(getEmailDeliveryStatusMeta('sent')).toEqual({ label: 'Sent', variant: 'success' })
    expect(getEmailDeliveryStatusMeta('failed')).toEqual({ label: 'Failed', variant: 'destructive' })
    expect(getEmailDeliveryStatusMeta('skipped')).toEqual({ label: 'Skipped', variant: 'muted' })
    expect(getEmailDeliveryStatusMeta('retrying')).toEqual({ label: 'Retrying', variant: 'warning' })
    expect(getEmailDeliveryStatusMeta('queued_future').variant).toBe('outline')
  })
})

describe('email audit filtering, failed counts, IST bounds, JSON, and dismissal keys', () => {
  const fixedNow = new Date('2026-12-21T12:00:00+05:30')

  it('counts failed records across all dates and excludes sent, skipped, and retrying', () => {
    const records = [
      makeAuditRecord({ id: '1', delivery_status: 'sent' }),
      makeAuditRecord({ id: '2', delivery_status: 'failed', created_at_ist: '2026-12-21T10:00:00+05:30' }),
      makeAuditRecord({ id: '3', delivery_status: 'failed', created_at_ist: '2026-12-01T10:00:00+05:30' }),
      makeAuditRecord({ id: '4', delivery_status: 'skipped' }),
      makeAuditRecord({ id: '5', delivery_status: 'retrying' }),
    ]
    expect(countFailedAuditEmails(records)).toBe(2)
  })

  it('computes Today IST and inclusive Last 7 Days IST bounds accurately', () => {
    expect(resolveEmailAuditDateBounds('today_ist', undefined, undefined, fixedNow)).toEqual({
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      error: null,
    })
    expect(resolveEmailAuditDateBounds('last_7_days_ist', undefined, undefined, fixedNow)).toEqual({
      startDate: '2026-12-15',
      endDate: '2026-12-21',
      error: null,
    })
    expect(
      resolveEmailAuditDateBounds('custom', '2026-12-22', '2026-12-20', fixedNow).error,
    ).toBeTruthy()
  })

  it('filters by delivery status, direction, and case-insensitive recipient search', () => {
    const records = [
      makeAuditRecord({
        id: '1',
        delivery_status: 'failed',
        direction: 'outgoing',
        recipients: ['Alpha.User@example.com'],
      }),
      makeAuditRecord({
        id: '2',
        delivery_status: 'sent',
        direction: 'incoming',
        recipients: ['other@example.com'],
      }),
    ]
    const result = filterEmailAuditRecords(
      records,
      { deliveryStatus: 'failed', direction: 'outgoing', search: 'alpha.user' },
      fixedNow,
    )
    expect(result.map((r) => r.id)).toEqual(['1'])
  })

  it('formats nested JSON safely with two-space indentation', () => {
    const formatted = formatPayloadJson({ a: 1, b: [null, 'x'] })
    expect(formatted).toContain('\n  "a": 1')
    expect(formatted).toContain('null')
    expect(formatPayloadJson(undefined)).toBe('null')
  })

  it('excludes skipped, in_app_only, and 0-recipient records from the Email Audit Logs UI list', () => {
    const visible = makeAuditRecord({ id: 'sent-1', delivery_status: 'sent' })
    const failedReal = makeAuditRecord({ id: 'fail-1', delivery_status: 'failed' })
    const skippedRoutine = makeAuditRecord({
      id: 'skip-1',
      event_type: 'CHECK_IN',
      delivery_status: 'skipped',
    })
    const inAppOnly = makeAuditRecord({
      id: 'inapp-1',
      event_type: 'BREAK_STARTED',
      delivery_status: 'sent',
      payload_json: { free_tier_policy: 'in_app_only' },
    })
    const zeroRecipientsCheckIn = makeAuditRecord({
      id: 'zero-1',
      module: 'ATTENDANCE',
      event_type: 'CHECK_IN',
      delivery_status: 'failed',
      recipients: [],
    })

    const filtered = [
      visible,
      failedReal,
      skippedRoutine,
      inAppOnly,
      zeroRecipientsCheckIn,
    ].filter(isEmailDispatchRecord)

    expect(filtered.map((r) => r.id)).toEqual(['sent-1', 'fail-1'])
  })

  it('scopes banner dismissal keys by viewer ID and session expiration', () => {
    expect(getEmailFailureDismissKey('dir-1', 1000)).not.toBe(
      getEmailFailureDismissKey('dir-2', 1000),
    )
    expect(getEmailFailureDismissKey('dir-1', 1000)).not.toBe(
      getEmailFailureDismissKey('dir-1', 2000),
    )
    expect(getEmailFailureDismissKey(null, 1000)).toBeNull()
  })
})
