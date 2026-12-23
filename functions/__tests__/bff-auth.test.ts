import { describe, expect, it } from 'vitest'
import {
  buildSessionCookie,
  clearSessionCookie,
  parseSessionCookie,
} from '../_shared/cookies'
import { validateOrigin } from '../_shared/csrf'
import { isAllowedSupabasePath } from '../api/supabase/[[path]]'

describe('Cloudflare BFF auth security', () => {
  it('builds, parses, and clears HttpOnly SameSite=Lax session cookies', () => {
    const cookie = buildSessionCookie('sid-123', true)
    expect(cookie).toContain('cms_ems_sid=sid-123')
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Max-Age=28800')
    expect(cookie).toContain('Secure')

    expect(parseSessionCookie('other=1; cms_ems_sid=sid-123')).toBe('sid-123')
    expect(parseSessionCookie(null)).toBeNull()

    const cleared = clearSessionCookie(true)
    expect(cleared).toContain('Max-Age=0')
  })

  it('validates CSRF origin for state-changing requests', () => {
    const validPost = new Request('https://app.example.com/api/auth/login', {
      method: 'POST',
      headers: { Origin: 'https://app.example.com' },
    })
    expect(validateOrigin(validPost)).toBe(true)

    const crossOriginPost = new Request('https://app.example.com/api/auth/login', {
      method: 'POST',
      headers: { Origin: 'https://evil.example.com' },
    })
    expect(validateOrigin(crossOriginPost)).toBe(false)

    const missingOriginPost = new Request('https://app.example.com/api/auth/login', {
      method: 'POST',
    })
    expect(validateOrigin(missingOriginPost)).toBe(false)
  })

  it('restricts Supabase proxy paths to approved REST and admin-invite-user endpoints', () => {
    expect(isAllowedSupabasePath('/rest/v1/users')).toBe(true)
    expect(isAllowedSupabasePath('/rest/v1/rpc/convert_lead')).toBe(true)
    expect(isAllowedSupabasePath('/storage/v1/object/cms-attachments/u1/file.pdf')).toBe(true)
    expect(isAllowedSupabasePath('/functions/v1/admin-invite-user')).toBe(true)
    expect(isAllowedSupabasePath('/auth/v1/admin/users')).toBe(false)
    expect(isAllowedSupabasePath('/rest/v1/../auth/v1/admin')).toBe(false)
  })
})
