import { describe, expect, it, vi } from 'vitest'
import {
  isAuthorizedForAuditEvent,
  isAuthorizedForEmployeeAudit,
  resolveAuthorizedEmployeeEmail,
} from '../_shared/audit-employee-resolver'
import {
  handleValidatedAuditSend,
  type AuditSendEnv,
  type AuthenticatedAuditActor,
} from '../api/audit/send'
import type { ActiveUserProfile } from '../_shared/session'

const EMP_A_ID = '11111111-1111-4111-8111-111111111111'
const EMP_B_ID = '22222222-2222-4222-8222-222222222222'
const LEAD_ENG_ID = '33333333-3333-4333-8333-333333333333'
const LEAD_DES_ID = '44444444-4444-4444-8444-444444444444'
const DIR_ID = '55555555-5555-4555-8555-555555555555'
const LEAVE_ID = '66666666-6666-4666-8666-666666666666'
const TASK_ID = '77777777-7777-4777-8777-777777777777'
const MISSING_ID = '88888888-8888-4888-8888-888888888888'

const empA: ActiveUserProfile = {
  id: EMP_A_ID,
  email: 'empa@synnoviq.test',
  full_name: 'Employee A',
  role: 'employee',
  is_active: true,
  department: 'Engineering',
  daily_capacity_hrs: 8,
}

const empB: ActiveUserProfile = {
  id: EMP_B_ID,
  email: 'empb@synnoviq.test',
  full_name: 'Employee B',
  role: 'employee',
  is_active: true,
  department: 'Design',
  daily_capacity_hrs: 8,
}

const leadEng: ActiveUserProfile = {
  id: LEAD_ENG_ID,
  email: 'lead.eng@synnoviq.test',
  full_name: 'Engineering Lead',
  role: 'dept_lead',
  is_active: true,
  department: 'Engineering',
  daily_capacity_hrs: 8,
}

const leadDes: ActiveUserProfile = {
  id: LEAD_DES_ID,
  email: 'lead.des@synnoviq.test',
  full_name: 'Design Lead',
  role: 'dept_lead',
  is_active: true,
  department: 'Design',
  daily_capacity_hrs: 8,
}

const director: ActiveUserProfile = {
  id: DIR_ID,
  email: 'director@synnoviq.test',
  full_name: 'Director User',
  role: 'director',
  is_active: true,
  department: 'Operations',
  daily_capacity_hrs: 8,
}

const baseEnv: AuditSendEnv = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'super-secret-service-role-key',
  DIRECTOR_EMAIL: 'director@synnoviq.test',
  COMPANY_EMAIL: 'company@synnoviq.test',
  RESEND_API_KEY: 're_test_key',
  AUTH_SESSION_STORE: {} as DurableObjectNamespace,
  AUTH_RATE_LIMIT: {} as DurableObjectNamespace,
}

function makeAuth(profile: ActiveUserProfile): AuthenticatedAuditActor {
  return {
    accessToken: 'user-jwt',
    actorEmail: profile.email,
    profile,
  }
}

describe('secure backend employee email resolution', () => {
  it('enforces RBAC policy for self, director, system_manager, and same-dept dept_lead', () => {
    expect(isAuthorizedForEmployeeAudit(empA, empA)).toBe(true)
    expect(isAuthorizedForEmployeeAudit(empA, empB)).toBe(false)
    expect(isAuthorizedForEmployeeAudit(leadEng, empA)).toBe(true)
    expect(isAuthorizedForEmployeeAudit(leadEng, empB)).toBe(false)
    expect(isAuthorizedForEmployeeAudit(leadDes, empB)).toBe(true)
    expect(isAuthorizedForEmployeeAudit(director, empA)).toBe(true)
    expect(isAuthorizedForEmployeeAudit(director, empB)).toBe(true)
    expect(isAuthorizedForEmployeeAudit({ ...director, is_active: false }, empA)).toBe(false)
  })

  it('resolves employee email authoritatively using user_id and employee_id with globalThis fetch receiver', async () => {
    const strictFetch = function (this: unknown, input: RequestInfo | URL) {
      if (this !== globalThis) {
        return Promise.reject(new TypeError('Illegal invocation'))
      }
      const url = String(input)
      if (url.includes(`/rest/v1/users?id=eq.${EMP_A_ID}`)) {
        return Promise.resolve(new Response(JSON.stringify([empA]), { status: 200 }))
      }
      return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
    } as unknown as typeof fetch

    const byUserId = await resolveAuthorizedEmployeeEmail({
      env: baseEnv,
      actor: director,
      module: 'ATTENDANCE',
      payload: { user_id: EMP_A_ID },
      fetchFn: strictFetch,
    })
    expect(byUserId).toEqual({
      ok: true,
      employeeId: EMP_A_ID,
      employeeEmail: 'empa@synnoviq.test',
      source: 'user_id',
    })

    const byEmployeeId = await resolveAuthorizedEmployeeEmail({
      env: baseEnv,
      actor: leadEng,
      module: 'LEAVE',
      payload: { employee_id: EMP_A_ID },
      fetchFn: strictFetch,
    })
    expect(byEmployeeId).toEqual({
      ok: true,
      employeeId: EMP_A_ID,
      employeeEmail: 'empa@synnoviq.test',
      source: 'employee_id',
    })
  })

  it('uses authenticated session fallback strictly for self-related modules and rejects non-self modules without identifiers', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes(`/rest/v1/users?id=eq.${EMP_A_ID}`)) {
        return new Response(JSON.stringify([empA]), { status: 200 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const attendanceSelf = await resolveAuthorizedEmployeeEmail({
      env: baseEnv,
      actor: empA,
      module: 'ATTENDANCE',
      payload: {},
      fetchFn: mockFetch as unknown as typeof fetch,
    })
    expect(attendanceSelf).toEqual({
      ok: true,
      employeeId: EMP_A_ID,
      employeeEmail: 'empa@synnoviq.test',
      source: 'session_self',
    })

    const crmMissingTarget = await resolveAuthorizedEmployeeEmail({
      env: baseEnv,
      actor: empA,
      module: 'CRM',
      payload: {},
      fetchFn: mockFetch as unknown as typeof fetch,
    })
    expect(crmMissingTarget).toMatchObject({
      ok: false,
      code: 'UNIDENTIFIABLE_TARGET',
      httpStatus: 200,
    })
  })

  it('resolves entity-based events (leave_id, task_id) and allows authorized manager actions with full 3-mailbox routing', async () => {
    const resendBodies: Array<{ to: string[] }> = []
    const auditLogs: Array<Record<string, unknown>> = []

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes(`/rest/v1/leaves?id=eq.${LEAVE_ID}`)) {
        return new Response(JSON.stringify([{ user_id: EMP_A_ID }]), { status: 200 })
      }
      if (url.includes(`/rest/v1/tasks?id=eq.${TASK_ID}`)) {
        return new Response(JSON.stringify([{ assignee_id: EMP_B_ID }]), { status: 200 })
      }
      if (url.includes(`/rest/v1/users?id=eq.${EMP_A_ID}`)) {
        return new Response(JSON.stringify([empA]), { status: 200 })
      }
      if (url.includes(`/rest/v1/users?id=eq.${EMP_B_ID}`)) {
        return new Response(JSON.stringify([empB]), { status: 200 })
      }
      if (url === 'https://api.resend.com/emails') {
        resendBodies.push(JSON.parse(String(init?.body)) as { to: string[] })
        return new Response(JSON.stringify({ id: 'resend-ok-1' }), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        auditLogs.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
        return new Response(JSON.stringify([{ id: 'audit-1' }]), { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const leaveOutcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        subjectContext: LEAVE_ID,
        payload: { leave_id: LEAVE_ID, decision: 'approved' },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(leaveOutcome.status).toBe(200)
    expect(leaveOutcome.body.delivery_status).toBe('sent')
    expect(resendBodies[0]?.to).toEqual([
      'director@synnoviq.test',
      'empa@synnoviq.test',
      'director@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])
    expect(auditLogs[0]?.delivery_status).toBe('sent')

    const taskOutcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(leadDes),
      data: {
        module: 'TASKS',
        eventType: 'TASK_DONE',
        subjectContext: TASK_ID,
        payload: { task_id: TASK_ID },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(taskOutcome.status).toBe(200)
    expect(taskOutcome.body.delivery_status).toBe('skipped')
    expect(resendBodies).toHaveLength(1)
    expect(auditLogs[1]?.recipients).toEqual([
      'director@synnoviq.test',
      'empb@synnoviq.test',
    ])
  })

  it('rejects unauthorized employee IDs with 403, logs failed status, never calls Resend, and never leaks target email', async () => {
    const resendSpy = vi.fn()
    const auditLogs: Array<Record<string, unknown>> = []

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes(`/rest/v1/users?id=eq.${EMP_B_ID}`)) {
        return new Response(JSON.stringify([empB]), { status: 200 })
      }
      if (url === 'https://api.resend.com/emails') {
        resendSpy()
        return new Response(JSON.stringify({ id: 'should-not-send' }), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        auditLogs.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
        return new Response(JSON.stringify([{ id: 'audit-deny-1' }]), { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const outcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(empA),
      data: {
        module: 'ATTENDANCE',
        eventType: 'CHECK_IN',
        subjectContext: 'spoof',
        payload: { employee_id: EMP_B_ID },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(outcome.status).toBe(403)
    expect(outcome.body.delivery_status).toBe('failed')
    expect(JSON.stringify(outcome.body)).not.toContain(empB.email)
    expect(JSON.stringify(outcome.body)).not.toContain(baseEnv.SUPABASE_SERVICE_ROLE_KEY!)
    expect(resendSpy).not.toHaveBeenCalled()
    expect(auditLogs[0]?.delivery_status).toBe('failed')
    expect(String(auditLogs[0]?.last_error)).toContain('not authorized')
  })

  it('rejects untrusted mismatched client-supplied employee email without sending', async () => {
    const resendSpy = vi.fn()
    const auditLogs: Array<Record<string, unknown>> = []

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes(`/rest/v1/users?id=eq.${EMP_A_ID}`)) {
        return new Response(JSON.stringify([empA]), { status: 200 })
      }
      if (url === 'https://api.resend.com/emails') {
        resendSpy()
        return new Response(JSON.stringify({ id: 'bad' }), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        auditLogs.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
        return new Response(JSON.stringify([{ id: 'audit-mismatch' }]), { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const outcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'ATTENDANCE',
        eventType: 'CHECK_IN',
        subjectContext: 'mismatch',
        payload: { employee_id: EMP_A_ID },
        employeeEmail: 'attacker@evil.example',
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(outcome.status).toBe(200)
    expect(outcome.body.delivery_status).toBe('failed')
    expect(resendSpy).not.toHaveBeenCalled()
    expect(auditLogs[0]?.delivery_status).toBe('failed')
    expect(String(auditLogs[0]?.last_error)).toContain('does not match')
  })

  it('handles missing employee, missing/invalid DB email, DB failure, and audit log failure non-disruptively', async () => {
    // Missing employee record
    const missingFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/rest/v1/users?')) return new Response(JSON.stringify([]), { status: 200 })
      if (url.includes('/rest/v1/email_audit_logs')) {
        return new Response(JSON.stringify([{ id: 'log-miss' }]), { status: 201 })
      }
      throw new Error(`Unexpected call: ${url}`)
    })
    const missingOutcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        subjectContext: 'missing',
        payload: { user_id: MISSING_ID },
      },
      fetchFn: missingFetch as unknown as typeof fetch,
    })
    expect(missingOutcome).toEqual({
      status: 200,
      body: {
        id: 'log-miss',
        delivery_status: 'failed',
        retry_count: 0,
        audit_logged: true,
        audit_log_error: null,
      },
    })

    // Invalid DB email
    const badEmailFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/rest/v1/users?')) {
        return new Response(JSON.stringify([{ ...empA, email: 'invalid-email' }]), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        return new Response(JSON.stringify([{ id: 'log-bad-email' }]), { status: 201 })
      }
      throw new Error(`Unexpected call: ${url}`)
    })
    const badEmailOutcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'ATTENDANCE',
        eventType: 'CHECK_IN',
        subjectContext: 'bad-email',
        payload: { user_id: EMP_A_ID },
      },
      fetchFn: badEmailFetch as unknown as typeof fetch,
    })
    expect(badEmailOutcome).toEqual({
      status: 200,
      body: {
        id: 'log-bad-email',
        delivery_status: 'failed',
        retry_count: 0,
        audit_logged: true,
        audit_log_error: null,
      },
    })

    // DB lookup failure + audit log creation failure (must never throw or leak secrets)
    const totalFailureFetch = vi.fn(async () => {
      throw new Error('DB offline super-secret-service-role-key')
    })
    const totalFailureOutcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'ATTENDANCE',
        eventType: 'CHECK_IN',
        subjectContext: 'db-down',
        payload: { user_id: EMP_A_ID },
      },
      fetchFn: totalFailureFetch as unknown as typeof fetch,
    })
    expect(totalFailureOutcome).toEqual({
      status: 200,
      body: {
        id: null,
        delivery_status: 'failed',
        retry_count: 0,
        audit_logged: false,
        audit_log_error: 'Network error while persisting audit log.',
      },
    })
    expect(JSON.stringify(totalFailureOutcome)).not.toContain('super-secret-service-role-key')
  })

  it('prevents partial delivery when mandatory env mailbox is missing and deduplicates when resolved employee equals director', async () => {
    const resendSpy = vi.fn()
    const auditLogs: Array<Record<string, unknown>> = []

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes(`/rest/v1/users?id=eq.${DIR_ID}`)) {
        return new Response(JSON.stringify([director]), { status: 200 })
      }
      if (url === 'https://api.resend.com/emails') {
        resendSpy(JSON.parse(String(init?.body)))
        return new Response(JSON.stringify({ id: 'dedup-ok' }), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        auditLogs.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
        return new Response(JSON.stringify([{ id: 'audit-env' }]), { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    // Missing COMPANY_EMAIL must stop Resend delivery for critical_full (FINANCE)
    const missingEnvOutcome = await handleValidatedAuditSend({
      env: { ...baseEnv, COMPANY_EMAIL: undefined },
      auth: makeAuth(director),
      data: {
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        subjectContext: 'no-company',
        payload: { user_id: DIR_ID },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })
    expect(missingEnvOutcome.body.delivery_status).toBe('failed')
    expect(resendSpy).not.toHaveBeenCalled()
    expect(String(auditLogs[0]?.last_error)).toContain('COMPANY_EMAIL is not configured.')

    // Valid env where director IS the employee -> deduplicated to 2 unique mailboxes
    const dedupOutcome = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'FINANCE',
        eventType: 'COMMERCIAL_APPROVED',
        subjectContext: 'self-dir',
        payload: { user_id: DIR_ID },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })
    expect(dedupOutcome.body.delivery_status).toBe('sent')
    expect(resendSpy).toHaveBeenCalledTimes(1)
    expect(resendSpy.mock.calls[0]?.[0]?.to).toEqual([
      'director@synnoviq.test',
      'company@synnoviq.test',
      'director@synnoviq.com',
      'synnoviqtechnologies@gmail.com',
    ])
  })

  it('rejects explicit user_id, employee_id, or assignee_id that conflicts with the authoritative entity owner', async () => {
    const resendSpy = vi.fn()
    const auditLogs: Array<Record<string, unknown>> = []

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes(`/rest/v1/leaves?id=eq.${LEAVE_ID}`)) {
        return new Response(JSON.stringify([{ user_id: EMP_B_ID }]), { status: 200 })
      }
      if (url.includes(`/rest/v1/tasks?id=eq.${TASK_ID}`)) {
        return new Response(JSON.stringify([{ assignee_id: EMP_B_ID }]), { status: 200 })
      }
      if (url === 'https://api.resend.com/emails') {
        resendSpy()
        return new Response(JSON.stringify({ id: 'should-not-send' }), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        auditLogs.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
        return new Response(JSON.stringify([{ id: 'audit-conflict' }]), { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const leaveConflict = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        subjectContext: 'conflict-leave',
        payload: { user_id: EMP_A_ID, leave_id: LEAVE_ID },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })
    expect(leaveConflict.status).toBe(200)
    expect(leaveConflict.body.delivery_status).toBe('failed')
    expect(String(auditLogs[0]?.last_error)).toContain('conflicts with the authoritative entity owner')

    const taskConflict = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(director),
      data: {
        module: 'TASKS',
        eventType: 'TASK_DONE',
        subjectContext: 'conflict-task',
        payload: { task_id: TASK_ID, assignee_id: EMP_A_ID },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })
    expect(taskConflict.status).toBe(200)
    expect(taskConflict.body.delivery_status).toBe('failed')
    expect(String(auditLogs[1]?.last_error)).toContain('conflicts with the authoritative entity owner')
    expect(resendSpy).not.toHaveBeenCalled()
  })

  it('enforces event-specific authorization and sanitizes 403 audit log entries against forgery', async () => {
    // Event-specific role checks even when targeting self
    expect(isAuthorizedForAuditEvent(empA, empA, 'CHECK_IN')).toBe(true)
    expect(isAuthorizedForAuditEvent(empA, empA, 'LEAVE_APPLIED')).toBe(true)
    expect(isAuthorizedForAuditEvent(empA, empA, 'LEAVE_APPROVED')).toBe(false)
    expect(isAuthorizedForAuditEvent(empA, empA, 'TASK_CREATED')).toBe(false)
    expect(isAuthorizedForAuditEvent(empA, empA, 'COMMERCIAL_REVIEWED')).toBe(false)
    expect(isAuthorizedForAuditEvent(leadEng, empA, 'LEAVE_APPROVED')).toBe(true)
    expect(isAuthorizedForAuditEvent(leadEng, empA, 'COMMERCIAL_REVIEWED')).toBe(false)
    expect(isAuthorizedForAuditEvent(director, empA, 'COMMERCIAL_REVIEWED')).toBe(true)

    const resendSpy = vi.fn()
    const auditLogs: Array<Record<string, unknown>> = []
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes(`/rest/v1/users?id=eq.${EMP_A_ID}`)) {
        return new Response(JSON.stringify([empA]), { status: 200 })
      }
      if (url === 'https://api.resend.com/emails') {
        resendSpy()
        return new Response(JSON.stringify({ id: 'should-not-send' }), { status: 200 })
      }
      if (url.includes('/rest/v1/email_audit_logs')) {
        auditLogs.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
        return new Response(JSON.stringify([{ id: 'audit-sanitized' }]), { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })

    const forgedAttempt = await handleValidatedAuditSend({
      env: baseEnv,
      auth: makeAuth(empA),
      data: {
        module: 'LEAVE',
        eventType: 'LEAVE_APPROVED',
        subjectContext: 'FORGED APPROVAL SUBJECT',
        payload: { user_id: EMP_A_ID, forged_note: 'fake-approved-by-director' },
      },
      fetchFn: mockFetch as unknown as typeof fetch,
    })

    expect(forgedAttempt.status).toBe(403)
    expect(forgedAttempt.body.delivery_status).toBe('failed')
    expect(resendSpy).not.toHaveBeenCalled()
    expect(auditLogs).toHaveLength(1)
    expect(auditLogs[0]?.module).toBe('SYSTEM_AUDIT')
    expect(auditLogs[0]?.event_type).toBe('AUDIT_AUTHORIZATION_DENIED')
    expect(auditLogs[0]?.delivery_status).toBe('failed')
    expect(String(auditLogs[0]?.subject)).not.toContain('FORGED APPROVAL SUBJECT')
    expect(JSON.stringify(auditLogs[0]?.payload_json)).not.toContain('fake-approved-by-director')

    // Confirm audit log insert used server-side service role key, not the user JWT.
    const auditInsertCall = mockFetch.mock.calls.find((call) =>
      String(call[0]).includes('/rest/v1/email_audit_logs'),
    )
    expect(auditInsertCall?.[1]?.headers).toMatchObject({
      apikey: baseEnv.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${baseEnv.SUPABASE_SERVICE_ROLE_KEY}`,
    })
  })

  it('skips DB audit log write gracefully when SUPABASE_SERVICE_ROLE_KEY is missing without leaking credentials or throwing', async () => {
    const fetchSpy = vi.fn()
    const outcome = await handleValidatedAuditSend({
      env: { ...baseEnv, SUPABASE_SERVICE_ROLE_KEY: undefined },
      auth: makeAuth(director),
      data: {
        module: 'ATTENDANCE',
        eventType: 'CHECK_IN',
        subjectContext: 'missing-service-role',
        payload: { user_id: EMP_A_ID },
      },
      fetchFn: fetchSpy as unknown as typeof fetch,
    })

    expect(outcome).toEqual({
      status: 200,
      body: {
        id: null,
        delivery_status: 'failed',
        retry_count: 0,
        audit_logged: false,
        audit_log_error: 'SUPABASE_SERVICE_ROLE_KEY is not configured for audit logging.',
      },
    })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
