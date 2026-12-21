import { describe, expect, it, vi } from 'vitest'
import {
  buildDelayAlertDedupeKey,
  getIstDateTimeParts,
  isSundayIst,
  runDelayScanner,
  type DelayScannerEnv,
} from '../_shared/delay-scanner'
import { validateAuditSendPayload } from '../api/audit/send'

const mockEnv: DelayScannerEnv = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  DIRECTOR_EMAIL: 'director@synnoviq.com',
}

describe('delay-scanner & /api/audit/send', () => {
  it('computes Asia/Kolkata IST date, time, and Sunday skip accurately', () => {
    // 2026-12-20 is Sunday in IST (04:30Z = 10:00 IST)
    const sundayIst = new Date('2026-12-20T04:30:00Z')
    expect(isSundayIst(sundayIst)).toBe(true)
    expect(getIstDateTimeParts(sundayIst)).toEqual({
      dateStr: '2026-12-20',
      timeHHMM: '10:00',
      weekday: 0,
    })

    // 2026-12-21 is Monday in IST (04:05Z = 09:35 IST)
    const mondayIst = new Date('2026-12-21T04:05:00Z')
    expect(isSundayIst(mondayIst)).toBe(false)
    expect(getIstDateTimeParts(mondayIst)).toEqual({
      dateStr: '2026-12-21',
      timeHHMM: '09:35',
      weekday: 1,
    })
  })

  it('skips all delay checks on Sunday IST without querying Supabase', async () => {
    const mockFetch = vi.fn()
    const summary = await runDelayScanner(mockEnv, {
      now: new Date('2026-12-20T05:00:00Z'),
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(summary).toEqual({
      skipped: true,
      reason: 'sunday_weekly_off',
      istDate: '2026-12-20',
      istTime: '10:30',
      alertsCreated: 0,
      dedupedCount: 0,
    })
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('generates deterministic dedupe keys and suppresses duplicate alerts on repeat scans', async () => {
    const key = buildDelayAlertDedupeKey('user', 'u-1', 'MISSED_LOGIN', '2026-12-21')
    expect(key).toBe('delay:2026-12-21:user:u-1:MISSED_LOGIN')

    const mockFetch = vi.fn(async (url: string) => {
      if (url.includes('/email_audit_logs?')) {
        return new Response(JSON.stringify([{ payload_json: { dedupe_key: key } }]), {
          status: 200,
        })
      }
      if (url.includes('/users?')) {
        return new Response(
          JSON.stringify([
            {
              id: 'u-1',
              email: 'emp1@synnoviq.com',
              full_name: 'Emp One',
              is_active: true,
              gender_category: 'male',
            },
          ]),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const summary = await runDelayScanner(mockEnv, {
      now: new Date('2026-12-21T04:15:00Z'), // 09:45 IST Monday
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(summary.skipped).toBe(false)
    expect(summary.alertsCreated).toBe(0)
    expect(summary.dedupedCount).toBe(1)
  })

  it('validates /api/audit/send request payloads strictly', () => {
    expect(validateAuditSendPayload(null).ok).toBe(false)
    expect(validateAuditSendPayload({ module: 'INVALID', eventType: 'X', subjectContext: 'Y' }).ok).toBe(false)
    expect(validateAuditSendPayload({ module: 'ATTENDANCE', eventType: '', subjectContext: 'Y' }).ok).toBe(false)
    expect(validateAuditSendPayload({ module: 'ATTENDANCE', eventType: 'CHECK_IN', subjectContext: '' }).ok).toBe(false)

    const valid = validateAuditSendPayload({
      module: 'attendance',
      eventType: 'CHECK_IN',
      subjectContext: 'EMP-001',
      payload: { late_mins: 0 },
      employeeEmail: 'emp01@synnoviq.com',
    })
    expect(valid.ok).toBe(true)
    if (valid.ok) {
      expect(valid.data.module).toBe('ATTENDANCE')
      expect(valid.data.eventType).toBe('CHECK_IN')
    }
  })
})
