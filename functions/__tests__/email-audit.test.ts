import { describe, expect, it, vi } from 'vitest'
import {
  AUDIT_MODULES,
  buildAuditRecipients,
  classifyAuditEmailPolicy,
  formatAuditEmailSubject,
  getAuditRecipients,
  recordAndSendAuditEmail,
  validateMandatoryAuditRecipients,
} from '../_shared/email-audit'

describe('email-audit shared helper', () => {
  it('formats standardized audit email subjects in IST across all 9 modules', () => {
    const fixedDate = new Date('2026-12-21T05:15:30Z') // 10:45:30 IST

    for (const moduleName of AUDIT_MODULES) {
      const subject = formatAuditEmailSubject({
        module: moduleName,
        eventType: 'check in',
        subjectContext: 'EMP-2JLP8D',
        now: fixedDate,
      })

      expect(subject).toBe(
        `[SYNNOVIQ-RECORD] [${moduleName}] [CHECK_IN] [2026-12-21 10:45:30 IST] EMP-2JLP8D`,
      )
    }
  })

  it('requires DIRECTOR_EMAIL, COMPANY_EMAIL, and employeeEmail with case-insensitive deduplication and no hardcoded fallbacks', () => {
    const recipients = buildAuditRecipients({
      directorEmail: 'Director@Synnoviq.com ',
      companyEmail: 'Company@Synnoviq.com ',
      employeeEmail: 'emp01@synnoviq.com',
      extraRecipients: [
        'COMPANY@SYNNOVIQ.COM',
        'emp01@synnoviq.com',
        'invalid-email',
        '',
        null,
        'lead@synnoviq.com',
      ],
    })

    expect(recipients).toEqual([
      'director@synnoviq.com',
      'company@synnoviq.com',
      'emp01@synnoviq.com',
      'lead@synnoviq.com',
    ])

    // Without companyEmail, ZERO hardcoded fallback email is inserted.
    const missingCompany = validateMandatoryAuditRecipients({
      directorEmail: 'director@synnoviq.com',
      employeeEmail: 'emp01@synnoviq.com',
    })
    expect(missingCompany.ok).toBe(false)
    expect(missingCompany.errors).toEqual(['COMPANY_EMAIL is not configured.'])
    expect(missingCompany.recipients).toEqual([
      'director@synnoviq.com',
      'emp01@synnoviq.com',
    ])
  })

  it('retries Resend failures up to 3 attempts and records delivery status in email_audit_logs', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('Rate limited', { status: 429 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'resend-msg-123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 'audit-row-1' }]), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'ATTENDANCE',
        eventType: 'MISSED_LOGIN',
        subjectContext: 'EMP-001',
        actorEmail: 'emp01@synnoviq.com',
        employeeEmail: 'emp01@synnoviq.com',
        accessToken: 'jwt-token',
      },
      mockFetch as unknown as typeof fetch,
    )

    expect(result.deliveryStatus).toBe('sent')
    expect(result.recipients).toEqual([
      'director@synnoviq.com',
      'emp01@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])
    expect(result.auditLogged).toBe(true)
    expect(result.auditLogError).toBeNull()
    expect(result.id).toBe('audit-row-1')
    expect(result.providerMsgId).toBe('resend-msg-123')
    expect(result.retryCount).toBe(1)
    expect(result.lastError).toBeNull()
    expect(mockFetch).toHaveBeenCalledTimes(3)
    expect(mockFetch.mock.calls[2]?.[0]).toBe('https://test.supabase.co/rest/v1/email_audit_logs')
    expect(mockFetch.mock.calls[2]?.[1]?.headers).toMatchObject({
      apikey: 'service-role-test-key',
      Authorization: 'Bearer service-role-test-key',
    })
  })

  it('skips Resend for routine events (CHECK_IN, BREAK_STARTED, WORK_RESUMED) while still logging to email_audit_logs', async () => {
    const mockFetch = vi.fn().mockImplementation(
      async () => new Response(JSON.stringify([{ id: 'skip-audit-row' }]), { status: 201 }),
    )

    for (const eventType of ['CHECK_IN', 'CHECK_OUT', 'BREAK_STARTED', 'WORK_RESUMED']) {
      expect(classifyAuditEmailPolicy('ATTENDANCE', eventType)).toBe('in_app_only')
      const result = await recordAndSendAuditEmail(
        {
          SUPABASE_URL: 'https://test.supabase.co',
          SUPABASE_ANON_KEY: 'anon-key',
          SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
          DIRECTOR_EMAIL: 'director@synnoviq.com',
          COMPANY_EMAIL: 'synnoviqtechnologies@gmail.com',
          RESEND_API_KEY: 're_test_key',
        },
        {
          module: 'ATTENDANCE',
          eventType,
          subjectContext: 'EMP-001',
          actorEmail: 'emp01@synnoviq.com',
          employeeEmail: 'emp01@synnoviq.com',
          accessToken: 'jwt-token',
        },
        mockFetch as unknown as typeof fetch,
      )

      expect(result.deliveryStatus).toBe('skipped')
      expect(result.auditLogged).toBe(true)
      expect(result.providerMsgId).toBeNull()
    }

    // Only DB inserts occurred, zero Resend calls.
    expect(mockFetch).toHaveBeenCalledTimes(4)
    expect(
      mockFetch.mock.calls.every((c) => String(c[0]).endsWith('/rest/v1/email_audit_logs')),
    ).toBe(true)
  })

  it('routes critical_full (AUTH/FINANCE/DAILY_EOD_DIGEST) to DIRECTOR_EMAIL + COMPANY_EMAIL, and critical_alert (LEAVE/delays) to Director + employee only', () => {
    expect(classifyAuditEmailPolicy('AUTH', 'RESEND_INVITE')).toBe('critical_full')
    expect(classifyAuditEmailPolicy('FINANCE', 'COMMERCIAL_APPROVED')).toBe('critical_full')
    expect(classifyAuditEmailPolicy('ATTENDANCE', 'DAILY_EOD_DIGEST')).toBe('critical_full')
    expect(classifyAuditEmailPolicy('LEAVE', 'LEAVE_APPROVED')).toBe('critical_alert')
    expect(classifyAuditEmailPolicy('TASKS', 'OVERDUE_TASK')).toBe('critical_alert')
    expect(classifyAuditEmailPolicy('CRM', 'MISSED_CLIENT_FOLLOWUP')).toBe('critical_alert')

    const alertCheck = validateMandatoryAuditRecipients({
      directorEmail: 'director@synnoviq.com',
      companyEmail: 'synnoviqtechnologies@gmail.com',
      employeeEmail: 'emp01@synnoviq.com',
      policy: 'critical_alert',
    })
    expect(alertCheck.ok).toBe(true)
    expect(alertCheck.recipients).toEqual(['director@synnoviq.com', 'emp01@synnoviq.com'])

    const digestCheck = validateMandatoryAuditRecipients({
      directorEmail: 'director@synnoviq.com',
      companyEmail: 'synnoviqtechnologies@gmail.com',
      policy: 'critical_full',
    })
    expect(digestCheck.ok).toBe(true)
    expect(digestCheck.recipients).toEqual([
      'director@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])
  })

  it('marks delivery_status as failed after 3 failed Resend attempts and still logs to DB', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('Server error', { status: 500 }))
      .mockResolvedValueOnce(new Response('Server error', { status: 502 }))
      .mockRejectedValueOnce(new Error('Connection timeout'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 'audit-row-fail' }]), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        subjectContext: 'LV-123',
        employeeEmail: 'emp01@synnoviq.com',
        accessToken: 'jwt-token',
      },
      mockFetch as unknown as typeof fetch,
    )

    expect(result.deliveryStatus).toBe('failed')
    expect(result.auditLogged).toBe(true)
    expect(result.auditLogError).toBeNull()
    expect(result.id).toBe('audit-row-fail')
    expect(result.retryCount).toBe(2)
    expect(result.lastError).toContain('Connection timeout')
    expect(mockFetch).toHaveBeenCalledTimes(4)
  })

  it('writes audit record cleanly with skipped status when RESEND_API_KEY is missing and all mandatory recipients are valid', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 'audit-row-skip' }]), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
      },
      {
        module: 'SYSTEM_AUDIT',
        eventType: 'TEST_EVENT',
        subjectContext: 'LOCAL-CHECK',
        employeeEmail: 'emp01@synnoviq.com',
        accessToken: 'jwt-token',
      },
      mockFetch as unknown as typeof fetch,
    )

    expect(result.deliveryStatus).toBe('skipped')
    expect(result.auditLogged).toBe(true)
    expect(result.auditLogError).toBeNull()
    expect(result.id).toBe('audit-row-skip')
    expect(result.retryCount).toBe(0)
    expect(result.lastError).toBeNull()
    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(mockFetch.mock.calls[0]?.[0]).toBe('https://test.supabase.co/rest/v1/email_audit_logs')
  })

  it('reports auditLogged=false cleanly without altering deliveryStatus when service-role key is missing or DB persistence fails', async () => {
    // 1. Missing SUPABASE_SERVICE_ROLE_KEY while Resend succeeds
    const missingKeyFetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'resend-ok' }), { status: 200 }),
    )
    const missingKeyResult = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        subjectContext: 'NO-SERVICE-ROLE',
        employeeEmail: 'emp01@synnoviq.com',
        accessToken: 'user-jwt-must-not-be-used',
      },
      missingKeyFetch as unknown as typeof fetch,
    )
    expect(missingKeyResult.id).toBeNull()
    expect(missingKeyResult.deliveryStatus).toBe('sent')
    expect(missingKeyResult.auditLogged).toBe(false)
    expect(missingKeyResult.auditLogError).toContain('SUPABASE_SERVICE_ROLE_KEY')
    expect(missingKeyFetch).toHaveBeenCalledTimes(1)

    // 2. Service-role authentication rejected (401)
    const authRejectFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'resend-ok-2' }), { status: 200 }))
      .mockResolvedValueOnce(new Response('secret-body-leak', { status: 401 }))
    const authRejectResult = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'bad-secret-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        subjectContext: 'AUTH-REJECT',
        employeeEmail: 'emp01@synnoviq.com',
      },
      authRejectFetch as unknown as typeof fetch,
    )
    expect(authRejectResult.deliveryStatus).toBe('sent')
    expect(authRejectResult.auditLogged).toBe(false)
    expect(authRejectResult.auditLogError).toBe('Audit log persistence rejected by database authorization.')
    expect(authRejectResult.auditLogError).not.toContain('bad-secret-key')
    expect(authRejectResult.auditLogError).not.toContain('secret-body-leak')

    // 3. DB HTTP 500 failure (skipped email)
    const httpErrFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('internal sql error detail', { status: 500 }))
    const httpErrResult = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
      },
      {
        module: 'SYSTEM_AUDIT',
        eventType: 'CHECK',
        subjectContext: 'DB-500',
        employeeEmail: 'emp01@synnoviq.com',
      },
      httpErrFetch as unknown as typeof fetch,
    )
    expect(httpErrResult.deliveryStatus).toBe('skipped')
    expect(httpErrResult.auditLogged).toBe(false)
    expect(httpErrResult.auditLogError).toBe('Audit log persistence failed with HTTP 500.')
    expect(httpErrResult.auditLogError).not.toContain('internal sql')

    // 4. DB network error (failed email)
    const netErrFetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('Resend down'))
      .mockRejectedValueOnce(new Error('Resend down'))
      .mockRejectedValueOnce(new Error('Resend down'))
      .mockRejectedValueOnce(new Error('ECONNREFUSED service-role-test-key'))
    const netErrResult = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        subjectContext: 'DB-NET',
        employeeEmail: 'emp01@synnoviq.com',
      },
      netErrFetch as unknown as typeof fetch,
    )
    expect(netErrResult.deliveryStatus).toBe('failed')
    expect(netErrResult.auditLogged).toBe(false)
    expect(netErrResult.auditLogError).toBe('Network error while persisting audit log.')
    expect(netErrResult.auditLogError).not.toContain('service-role-test-key')

    // 5. HTTP 201 with missing/malformed confirmation id
    const badConfirmFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{}]), { status: 201 }))
    const badConfirmResult = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
      },
      {
        module: 'SYSTEM_AUDIT',
        eventType: 'CHECK',
        subjectContext: 'NO-ID',
        employeeEmail: 'emp01@synnoviq.com',
      },
      badConfirmFetch as unknown as typeof fetch,
    )
    expect(badConfirmResult.deliveryStatus).toBe('skipped')
    expect(badConfirmResult.id).toBeNull()
    expect(badConfirmResult.auditLogged).toBe(false)
    expect(badConfirmResult.auditLogError).toContain('did not confirm a record id')
  })

  it('invokes fetch with globalThis receiver to prevent Cloudflare Workers Illegal invocation', async () => {
    const observedReceivers: unknown[] = []
    const strictFetch = function (this: unknown, input: RequestInfo | URL) {
      observedReceivers.push(this)
      if (this !== globalThis) {
        return Promise.reject(new TypeError('Illegal invocation'))
      }
      if (String(input).includes('/rest/v1/email_audit_logs')) {
        return Promise.resolve(
          new Response(JSON.stringify([{ id: 'audit-recv-1' }]), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          }),
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify({ id: 'msg-receiver-ok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    } as unknown as typeof fetch

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        subjectContext: 'FIN-RECV',
        employeeEmail: 'emp@synnoviq.com',
        accessToken: 'jwt-token',
      },
      strictFetch,
    )

    expect(result.deliveryStatus).toBe('sent')
    expect(result.auditLogged).toBe(true)
    expect(result.auditLogError).toBeNull()
    expect(result.id).toBe('audit-recv-1')
    expect(result.recipients).toEqual([
      'director@synnoviq.com',
      'company@synnoviq.com',
      'emp@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])
    expect(observedReceivers.length).toBe(2)
    expect(observedReceivers.every((r) => r === globalThis)).toBe(true)
  })

  it('prevents partial delivery, never throws, and logs failed status to email_audit_logs when any mandatory recipient is missing or invalid', async () => {
    const cases: Array<{
      label: string
      module: 'FINANCE' | 'LEAVE'
      eventType: string
      env: { DIRECTOR_EMAIL?: string; COMPANY_EMAIL?: string }
      employeeEmail?: string | null
      expectedError: string
    }> = [
      {
        label: 'missing DIRECTOR_EMAIL',
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        env: { COMPANY_EMAIL: 'company@synnoviq.com' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'DIRECTOR_EMAIL is not configured.',
      },
      {
        label: 'invalid DIRECTOR_EMAIL',
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        env: { DIRECTOR_EMAIL: 'bad-director@nodomain', COMPANY_EMAIL: 'company@synnoviq.com' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'DIRECTOR_EMAIL is invalid.',
      },
      {
        label: 'missing COMPANY_EMAIL',
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        env: { DIRECTOR_EMAIL: 'director@synnoviq.com' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'COMPANY_EMAIL is not configured.',
      },
      {
        label: 'invalid COMPANY_EMAIL',
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        env: { DIRECTOR_EMAIL: 'director@synnoviq.com', COMPANY_EMAIL: 'not an email' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'COMPANY_EMAIL is invalid.',
      },
      {
        label: 'missing employeeEmail',
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        env: { DIRECTOR_EMAIL: 'director@synnoviq.com', COMPANY_EMAIL: 'company@synnoviq.com' },
        employeeEmail: null,
        expectedError: 'Concerned employee email is missing.',
      },
      {
        label: 'invalid employeeEmail',
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        env: { DIRECTOR_EMAIL: 'director@synnoviq.com', COMPANY_EMAIL: 'company@synnoviq.com' },
        employeeEmail: 'emp@',
        expectedError: 'Concerned employee email is invalid.',
      },
    ]

    for (const tc of cases) {
      const mockFetch = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 'log-fail-1' }]), { status: 201 }),
      )

      const result = await recordAndSendAuditEmail(
        {
          SUPABASE_URL: 'https://test.supabase.co',
          SUPABASE_ANON_KEY: 'anon-key',
          SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
          RESEND_API_KEY: 're_test_key',
          ...tc.env,
        },
        {
          module: tc.module,
          eventType: tc.eventType,
          subjectContext: tc.label,
          employeeEmail: tc.employeeEmail,
          accessToken: 'jwt-token',
        },
        mockFetch as unknown as typeof fetch,
      )

      expect(result.deliveryStatus, tc.label).toBe('failed')
      expect(result.providerMsgId, tc.label).toBeNull()
      expect(result.retryCount, tc.label).toBe(0)
      expect(result.lastError, tc.label).toContain(tc.expectedError)

      // Must NOT call Resend — ONLY the email_audit_logs insert!
      expect(mockFetch, tc.label).toHaveBeenCalledTimes(1)
      expect(mockFetch.mock.calls[0]?.[0], tc.label).toBe(
        'https://test.supabase.co/rest/v1/email_audit_logs',
      )
      const logged = JSON.parse(String(mockFetch.mock.calls[0]?.[1]?.body)) as Record<
        string,
        unknown
      >
      expect(logged.delivery_status, tc.label).toBe('failed')
      expect(String(logged.last_error), tc.label).toContain(tc.expectedError)
    }
  })

  it('validates email format strictly and deduplicates overlapping mandatory recipients', () => {
    const recipients = buildAuditRecipients({
      directorEmail: 'director@synnoviq.com',
      companyEmail: 'DIRECTOR@SYNNOVIQ.COM',
      employeeEmail: 'director@synnoviq.com',
      extraRecipients: ['bad-address@nodomain', 'a b@example.com', 'lead@example.com'],
    })
    expect(recipients).toEqual(['director@synnoviq.com', 'lead@example.com'])
  })

  it('merges original recipients with AUDIT_EMAILS or default director/company emails and deduplicates', async () => {
    expect(getAuditRecipients(['Emp01@Synnoviq.com', 'director@synnoviq.com', 'bad-email', ''])).toEqual([
      'emp01@synnoviq.com',
      'director@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])

    expect(
      getAuditRecipients('lead@synnoviq.com', {
        AUDIT_EMAILS: ' Director@Synnoviq.com , synnoviqtechnologies@gmail.com , LEAD@SYNNOVIQ.COM , invalid ',
      }),
    ).toEqual([
      'lead@synnoviq.com',
      'director@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'resend-merged-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'audit-merged-1' }]), { status: 201 }))

    const res = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'synnoviqtechnologies@gmail.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'TASKS',
        eventType: 'OVERDUE_TASK',
        subjectContext: 'TSK-101',
        employeeEmail: 'emp02@synnoviq.com',
      },
      mockFetch as unknown as typeof fetch,
    )

    expect(res.deliveryStatus).toBe('sent')
    expect(res.recipients).toEqual([
      'director@synnoviq.com',
      'emp02@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])
    const resendPayload = JSON.parse(String(mockFetch.mock.calls[0]?.[1]?.body)) as { to: string[] }
    const auditPayload = JSON.parse(String(mockFetch.mock.calls[1]?.[1]?.body)) as {
      recipients: string[]
    }
    expect(resendPayload.to).toEqual(res.recipients)
    expect(auditPayload.recipients).toEqual(res.recipients)
  })
})
