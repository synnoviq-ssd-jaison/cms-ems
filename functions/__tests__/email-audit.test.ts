import { describe, expect, it, vi } from 'vitest'
import {
  AUDIT_MODULES,
  COMPANY_AUDIT_EMAIL,
  buildAuditRecipients,
  formatAuditEmailSubject,
  recordAndSendAuditEmail,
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

  it('always includes DIRECTOR_EMAIL and company audit email, deduplicated case-insensitively', () => {
    const recipients = buildAuditRecipients({
      directorEmail: 'Director@Synnoviq.com ',
      employeeEmail: 'emp01@synnoviq.com',
      extraRecipients: [
        'SYNOVICTECHNOLOGIES@GMAIL.COM',
        'emp01@synnoviq.com',
        'invalid-email',
        '',
        null,
        'lead@synnoviq.com',
      ],
    })

    expect(recipients).toEqual([
      'director@synnoviq.com',
      COMPANY_AUDIT_EMAIL,
      'emp01@synnoviq.com',
      'lead@synnoviq.com',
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
        RESEND_API_KEY: 're_test_key',
      },
      {
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        subjectContext: 'LV-123',
        accessToken: 'jwt-token',
      },
      mockFetch as unknown as typeof fetch,
    )

    expect(result.deliveryStatus).toBe('failed')
    expect(result.retryCount).toBe(2)
    expect(result.lastError).toContain('Connection timeout')
    expect(mockFetch).toHaveBeenCalledTimes(4)
  })

  it('writes audit record cleanly with skipped status when RESEND_API_KEY is missing', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 201 }))

    const result = await recordAndSendAuditEmail(
      {
        SUPABASE_URL: 'https://test.supabase.co',
        SUPABASE_ANON_KEY: 'anon-key',
        DIRECTOR_EMAIL: 'director@synnoviq.com',
      },
      {
        module: 'SYSTEM_AUDIT',
        eventType: 'TEST_EVENT',
        subjectContext: 'LOCAL-CHECK',
        accessToken: 'jwt-token',
      },
      mockFetch as unknown as typeof fetch,
    )

    expect(result.deliveryStatus).toBe('skipped')
    expect(result.retryCount).toBe(0)
    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(mockFetch.mock.calls[0]?.[0]).toBe('https://test.supabase.co/rest/v1/email_audit_logs')
  })
})
