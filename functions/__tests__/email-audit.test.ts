import { describe, expect, it, vi } from 'vitest'
import {
  AUDIT_MODULES,
  buildAuditRecipients,
  formatAuditEmailSubject,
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
      .mockResolvedValueOnce(new Response(null, { status: 201 }))

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'ATTENDANCE',
        eventType: 'CHECK_IN',
        subjectContext: 'EMP-001',
        actorEmail: 'emp01@synnoviq.com',
        employeeEmail: 'emp01@synnoviq.com',
        accessToken: 'jwt-token',
      },
      mockFetch as unknown as typeof fetch,
    )

    expect(result.deliveryStatus).toBe('sent')
    expect(result.providerMsgId).toBe('resend-msg-123')
    expect(result.retryCount).toBe(1)
    expect(result.lastError).toBeNull()
    expect(mockFetch).toHaveBeenCalledTimes(3)
    expect(mockFetch.mock.calls[2]?.[0]).toBe('https://test.supabase.co/rest/v1/email_audit_logs')
  })

  it('marks delivery_status as failed after 3 failed Resend attempts and still logs to DB', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('Server error', { status: 500 }))
      .mockResolvedValueOnce(new Response('Server error', { status: 502 }))
      .mockRejectedValueOnce(new Error('Connection timeout'))
      .mockResolvedValueOnce(new Response(null, { status: 201 }))

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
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
    expect(result.retryCount).toBe(2)
    expect(result.lastError).toContain('Connection timeout')
    expect(mockFetch).toHaveBeenCalledTimes(4)
  })

  it('writes audit record cleanly with skipped status when RESEND_API_KEY is missing and all mandatory recipients are valid', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 201 }))

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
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
    expect(result.retryCount).toBe(0)
    expect(result.lastError).toBeNull()
    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(mockFetch.mock.calls[0]?.[0]).toBe('https://test.supabase.co/rest/v1/email_audit_logs')
  })

  it('invokes fetch with globalThis receiver to prevent Cloudflare Workers Illegal invocation', async () => {
    const observedReceivers: unknown[] = []
    const strictFetch = function (this: unknown) {
      observedReceivers.push(this)
      if (this !== globalThis) {
        return Promise.reject(new TypeError('Illegal invocation'))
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
        DIRECTOR_EMAIL: 'director@synnoviq.com',
        COMPANY_EMAIL: 'company@synnoviq.com',
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'ATTENDANCE',
        eventType: 'CHECK_IN',
        subjectContext: 'EMP-RECV',
        employeeEmail: 'emp@synnoviq.com',
        accessToken: 'jwt-token',
      },
      strictFetch,
    )

    expect(result.deliveryStatus).toBe('sent')
    expect(result.recipients).toEqual([
      'director@synnoviq.com',
      'company@synnoviq.com',
      'emp@synnoviq.com',
    ])
    expect(observedReceivers.length).toBe(2)
    expect(observedReceivers.every((r) => r === globalThis)).toBe(true)
  })

  it('prevents partial delivery, never throws, and logs failed status to email_audit_logs when any mandatory recipient is missing or invalid', async () => {
    const cases: Array<{
      label: string
      env: { DIRECTOR_EMAIL?: string; COMPANY_EMAIL?: string }
      employeeEmail?: string | null
      expectedError: string
    }> = [
      {
        label: 'missing DIRECTOR_EMAIL',
        env: { COMPANY_EMAIL: 'company@synnoviq.com' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'DIRECTOR_EMAIL is not configured.',
      },
      {
        label: 'invalid DIRECTOR_EMAIL',
        env: { DIRECTOR_EMAIL: 'bad-director@nodomain', COMPANY_EMAIL: 'company@synnoviq.com' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'DIRECTOR_EMAIL is invalid.',
      },
      {
        label: 'missing COMPANY_EMAIL',
        env: { DIRECTOR_EMAIL: 'director@synnoviq.com' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'COMPANY_EMAIL is not configured.',
      },
      {
        label: 'invalid COMPANY_EMAIL',
        env: { DIRECTOR_EMAIL: 'director@synnoviq.com', COMPANY_EMAIL: 'not an email' },
        employeeEmail: 'emp@synnoviq.com',
        expectedError: 'COMPANY_EMAIL is invalid.',
      },
      {
        label: 'missing employeeEmail',
        env: { DIRECTOR_EMAIL: 'director@synnoviq.com', COMPANY_EMAIL: 'company@synnoviq.com' },
        employeeEmail: null,
        expectedError: 'Concerned employee email is missing.',
      },
      {
        label: 'invalid employeeEmail',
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
          RESEND_API_KEY: 're_test_key',
          ...tc.env,
        },
        {
          module: 'ATTENDANCE',
          eventType: 'CHECK_IN',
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
})
