import { describe, expect, it } from 'vitest'
import { validateInviteRequest } from '../functions/_shared/validation'
import { errorResponse, jsonResponse } from '../functions/_shared/cors'

describe('admin-invite-user validation and helpers', () => {
  it('accepts valid director invitation payload', () => {
    const result = validateInviteRequest({
      email: 'New.Employee@Example.Test',
      full_name: 'Synthetic Employee',
      role: 'employee',
      department: 'Engineering',
      daily_capacity_hrs: 8,
      is_active: true,
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.email).toBe('new.employee@example.test')
      expect(result.data.role).toBe('employee')
      expect(result.data.department).toBe('Engineering')
    }
  })

  it('rejects invalid email, invalid role, empty department, and invalid daily capacity', () => {
    expect(
      validateInviteRequest({
        email: 'not-an-email',
        full_name: 'Test',
        role: 'employee',
        department: 'Engineering',
        daily_capacity_hrs: 8,
      }).ok,
    ).toBe(false)

    expect(
      validateInviteRequest({
        email: 'user@example.test',
        full_name: 'Test',
        role: 'superadmin',
        department: 'Engineering',
        daily_capacity_hrs: 8,
      }).ok,
    ).toBe(false)

    expect(
      validateInviteRequest({
        email: 'user@example.test',
        full_name: 'Test',
        role: 'employee',
        department: '',
        daily_capacity_hrs: 8,
      }).ok,
    ).toBe(false)

    expect(
      validateInviteRequest({
        email: 'user@example.test',
        full_name: 'Test',
        role: 'employee',
        department: 'Engineering',
        daily_capacity_hrs: 25,
      }).ok,
    ).toBe(false)
  })

  it('formats JSON and error responses with CORS headers', async () => {
    const okRes = jsonResponse({ ok: true }, 201)
    expect(okRes.status).toBe(201)
    expect(okRes.headers.get('Access-Control-Allow-Origin')).toBe('*')

    const errRes = errorResponse('FORBIDDEN', 'Only directors allowed.', 403)
    expect(errRes.status).toBe(403)
    const body = (await errRes.json()) as { error: { code: string; message: string } }
    expect(body.error.code).toBe('FORBIDDEN')
  })
})
