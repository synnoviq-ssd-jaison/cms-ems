import { describe, expect, it, vi } from 'vitest'
import {
  buildDelayAlertDedupeKey,
  getIstDateTimeParts,
  isSundayIst,
  runDailyEodDigest,
  runDelayScanner,
  type DelayScannerEnv,
} from '../_shared/delay-scanner'
import { validateAuditSendPayload } from '../api/audit/send'

const mockEnv: DelayScannerEnv = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  DIRECTOR_EMAIL: 'director@synnoviq.com',
  COMPANY_EMAIL: 'company@synnoviq.com',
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
      notificationErrors: 0,
    })
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('inserts notifications matching public.notifications schema to employee and active directors only, excluding inactive directors', async () => {
    const notificationRequests: Array<{
      url: string
      headers: Record<string, string>
      body: Record<string, unknown>
    }> = []

    const empId = '11111111-1111-4111-8111-111111111111'
    const activeDirectorId = '22222222-2222-4222-8222-222222222222'
    const inactiveDirectorId = '33333333-3333-4333-8333-333333333333'

    const strictFetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
      if (this !== globalThis) {
        return Promise.reject(new TypeError('Illegal invocation'))
      }
      const url = String(input)
      if (url.includes('/rest/v1/users?')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              {
                id: empId,
                email: 'emp1@synnoviq.com',
                full_name: 'Emp One',
                role: 'employee',
                is_active: true,
                gender_category: 'male',
              },
              {
                id: activeDirectorId,
                email: 'director@synnoviq.com',
                full_name: 'Active Director',
                role: 'director',
                is_active: true,
                gender_category: 'female',
              },
              {
                id: inactiveDirectorId,
                email: 'old-director@synnoviq.com',
                full_name: 'Inactive Director',
                role: 'director',
                is_active: false,
                gender_category: 'male',
              },
            ]),
            { status: 200 },
          ),
        )
      }
      if (url.includes('/rest/v1/attendance_sessions?')) {
        // Active director already checked in; employee did not.
        return Promise.resolve(
          new Response(
            JSON.stringify([
              {
                id: '44444444-4444-4444-8444-444444444444',
                user_id: activeDirectorId,
                current_state: 'working',
                check_in_at: '2026-12-21T04:00:00Z',
              },
            ]),
            { status: 200 },
          ),
        )
      }
      if (url.includes('/rest/v1/notifications')) {
        notificationRequests.push({
          url,
          headers: (init?.headers ?? {}) as Record<string, string>,
          body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
        })
        return Promise.resolve(new Response(null, { status: 201 }))
      }
      if (url.includes('/rest/v1/email_audit_logs') && init?.method === 'POST') {
        return Promise.resolve(new Response(null, { status: 201 }))
      }
      return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
    } as unknown as typeof fetch

    const summary = await runDelayScanner(mockEnv, {
      now: new Date('2026-12-21T04:15:00Z'), // 09:45 IST Monday
      fetchFn: strictFetch,
    })

    expect(summary.skipped).toBe(false)
    expect(summary.alertsCreated).toBe(1)
    expect(summary.notificationErrors).toBe(0)
    expect(notificationRequests).toHaveLength(2)

    const recipientIds = notificationRequests.map((r) => r.body.recipient_id)
    expect(recipientIds).toEqual([empId, activeDirectorId])
    expect(recipientIds).not.toContain(inactiveDirectorId)

    for (const req of notificationRequests) {
      expect(req.url).toContain('?on_conflict=dedup_key')
      expect(req.headers.Prefer).toContain('resolution=ignore-duplicates')
      expect(req.body).toHaveProperty('entity_type', 'attendance')
      expect(req.body).toHaveProperty('entity_id', empId)
      expect(req.body).toHaveProperty('description')
      expect(req.body).toHaveProperty('link_path', `/employees/${empId}?tab=attendance`)
      expect(req.body).toHaveProperty('dedup_key')
      expect(req.body).not.toHaveProperty('module')
      expect(req.body).not.toHaveProperty('body')
      expect(req.body).not.toHaveProperty('link')
      expect(req.body).not.toHaveProperty('metadata')
    }
  })

  it('tracks notification insert failures instead of silently discarding errors', async () => {
    const empId = '55555555-5555-4555-8555-555555555555'
    const mockFetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/rest/v1/users?')) {
        return new Response(
          JSON.stringify([
            {
              id: empId,
              email: 'emp@synnoviq.com',
              full_name: 'Emp Fail',
              role: 'employee',
              is_active: true,
              gender_category: 'male',
            },
          ]),
          { status: 200 },
        )
      }
      if (url.includes('/rest/v1/notifications')) {
        return new Response('Bad Request', { status: 400 })
      }
      if (url.includes('/rest/v1/email_audit_logs') && init?.method === 'POST') {
        return new Response(null, { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const summary = await runDelayScanner(mockEnv, {
      now: new Date('2026-12-21T04:15:00Z'),
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(summary.alertsCreated).toBe(1)
    expect(summary.notificationErrors).toBe(1)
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

  it('generates and dispatches a single consolidated EOD digest and deduplicates repeat runs on the same IST day', async () => {
    const resendCalls: Array<Record<string, unknown>> = []
    let sentDigestAlready = false

    const mockFetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === 'https://api.resend.com/emails') {
        resendCalls.push(JSON.parse(String(init?.body ?? '{}')))
        return new Response(JSON.stringify({ id: 'digest-msg-1' }), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs?')) {
        return new Response(
          JSON.stringify(
            sentDigestAlready
              ? [{ payload_json: { dedupe_key: 'digest:2026-12-21:DAILY_EOD_DIGEST' } }]
              : [],
          ),
          { status: 200 },
        )
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        sentDigestAlready = true
        return new Response(JSON.stringify([{ id: 'audit-digest-1' }]), { status: 201 })
      }
      if (url.includes('/rest/v1/users?')) {
        return new Response(
          JSON.stringify([
            { id: 'u1', email: 'emp1@synnoviq.com', full_name: 'Emp One', role: 'employee', is_active: true },
            { id: 'u2', email: 'emp2@synnoviq.com', full_name: 'Emp Two', role: 'employee', is_active: true },
          ]),
          { status: 200 },
        )
      }
      if (url.includes('/rest/v1/attendance_sessions?')) {
        return new Response(
          JSON.stringify([
            { user_id: 'u1', net_worked_mins: 500, late_mins: 5, over_break_mins: 0, daily_status: 'present' },
          ]),
          { status: 200 },
        )
      }
      if (url.includes('/rest/v1/leaves?')) {
        return new Response(
          JSON.stringify([{ user_id: 'u2', leave_type: 'sick', status: 'approved' }]),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const envWithResend: DelayScannerEnv = {
      ...mockEnv,
      COMPANY_EMAIL: 'synnoviqtechnologies@gmail.com',
      EMAIL_FROM: 'noreply@synnoviq.com',
      RESEND_API_KEY: 're_test_key',
    }

    const first = await runDailyEodDigest(envWithResend, {
      now: new Date('2026-12-21T13:15:00Z'), // 18:45 IST Monday
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(first).toMatchObject({
      skipped: false,
      istDate: '2026-12-21',
      totalActiveEmployees: 2,
      checkedInCount: 1,
      onLeaveCount: 1,
      absentCount: 0,
      lateLoginsCount: 1,
      overBreaksCount: 0,
      deliveryStatus: 'sent',
    })
    expect(resendCalls).toHaveLength(1)
    expect(resendCalls[0]?.to).toEqual(['director@synnoviq.com', 'synnoviqtechnologies@gmail.com'])

    const second = await runDailyEodDigest(envWithResend, {
      now: new Date('2026-12-21T13:25:00Z'), // 18:55 IST Monday
      fetchFn: mockFetch as unknown as typeof fetch,
    })
    expect(second.skipped).toBe(true)
    expect(second.reason).toBe('already_sent_today')
    expect(resendCalls).toHaveLength(1)
  })

  it('throws an explicit error on Supabase read failures in serviceGet instead of silently returning empty data', async () => {
    const mockFetch = vi.fn(async () => new Response('Forbidden', { status: 403 }))

    await expect(
      runDelayScanner(mockEnv, {
        now: new Date('2026-12-21T04:15:00Z'),
        fetchFn: mockFetch as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/Supabase read failed \(HTTP 403\)/)
  })

  it('emits canonical OVERDUE_TASK and MISSED_CLIENT_FOLLOWUP event types aligned with frontend notifications', async () => {
    const notificationEvents: string[] = []
    const mockFetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/rest/v1/notifications')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { event_type?: string }
        if (body.event_type) notificationEvents.push(body.event_type)
        return new Response(null, { status: 201 })
      }
      if (url.includes('/rest/v1/users?')) {
        return new Response(
          JSON.stringify([
            {
              id: '11111111-1111-4111-8111-111111111111',
              email: 'emp1@synnoviq.com',
              full_name: 'Emp One',
              role: 'employee',
              is_active: true,
              gender_category: 'male',
            },
          ]),
          { status: 200 },
        )
      }
      if (url.includes('/rest/v1/tasks?')) {
        expect(url).toContain('status=neq.done')
        expect(url).not.toContain('completed')
        return new Response(
          JSON.stringify([
            {
              id: '44444444-4444-4444-8444-444444444444',
              title: 'Overdue Task',
              assignee_id: '11111111-1111-4111-8111-111111111111',
              due_date: '2026-12-20',
            },
          ]),
          { status: 200 },
        )
      }
      if (url.includes('/rest/v1/leads?')) {
        return new Response(
          JSON.stringify([
            {
              id: '55555555-5555-4555-8555-555555555555',
              title: 'Missed Lead',
              owner_id: '11111111-1111-4111-8111-111111111111',
              next_followup_at: '2026-12-20T10:00:00+05:30',
            },
          ]),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const summary = await runDelayScanner(mockEnv, {
      now: new Date('2026-12-21T03:45:00Z'), // 09:15 IST Monday (before 09:30 login check)
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(summary.alertsCreated).toBe(2)
    expect(notificationEvents).toEqual(['OVERDUE_TASK', 'MISSED_CLIENT_FOLLOWUP'])
  })
})
