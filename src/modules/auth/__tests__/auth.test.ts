import { beforeEach, describe, expect, it, vi } from 'vitest'
import acceptInvitePageSource from '@/modules/auth/pages/AcceptInvitePage.tsx?raw'
import loginPageSource from '@/modules/auth/pages/LoginPage.tsx?raw'
import resetPasswordPageSource from '@/modules/auth/pages/ResetPasswordPage.tsx?raw'
import routerSource from '@/app/router.tsx?raw'
import supabaseClientSource from '@/lib/supabase.ts?raw'
import {
  AuthModuleError,
  getDashboardPathForRole,
  hasRequiredRole,
  loginSchema,
  registerPublicUser,
  resetPasswordSchema,
} from '@/modules/auth'
import {
  getCurrentAuthenticatedUser,
  loginWithEmailPassword,
  logout,
  requestPasswordReset,
} from '@/modules/auth/services/auth.service'
import { detectAuthRedirectTarget } from '@/modules/auth/utils/auth-redirect'

const mockFetch = vi.fn()

describe('auth module (BFF integration)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('fetch', mockFetch)
  })

  it('validates login and reset password schemas', () => {
    expect(loginSchema.safeParse({ email: 'user@example.test', password: 'Password123!' }).success).toBe(true)
    expect(loginSchema.safeParse({ email: 'bad-email', password: '123' }).success).toBe(false)
    expect(
      resetPasswordSchema.safeParse({ password: 'Password123!', confirmPassword: 'Password123!' }).success,
    ).toBe(true)
    expect(
      resetPasswordSchema.safeParse({ password: 'Password123!', confirmPassword: 'Different!' }).success,
    ).toBe(false)
  })

  it('maps roles to authorized dashboards and checks role access', () => {
    expect(getDashboardPathForRole('director')).toBe('/director')
    expect(getDashboardPathForRole('system_manager')).toBe('/system-manager')
    expect(getDashboardPathForRole('dept_lead')).toBe('/dept-lead')
    expect(getDashboardPathForRole('employee')).toBe('/employee')

    expect(hasRequiredRole('director', ['director', 'system_manager'])).toBe(true)
    expect(hasRequiredRole('employee', ['director'])).toBe(false)
  })

  it('disables public registration', async () => {
    await expect(registerPublicUser()).rejects.toMatchObject({
      code: 'PUBLIC_SIGNUP_DISABLED',
    })
  })

  it('logs in through POST /api/auth/login with credentials include', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: {
          id: 'synth-user-1',
          email: 'director@example.test',
          full_name: 'Synthetic Director',
          role: 'director',
          is_active: true,
          department: 'Management',
          daily_capacity_hrs: 8,
        },
        session: {
          userId: 'synth-user-1',
          email: 'director@example.test',
          expiresAt: Date.now() + 28800_000,
        },
      }),
    })

    const result = await loginWithEmailPassword({
      email: 'director@example.test',
      password: 'Password123!',
    })

    expect(result.user.role).toBe('director')
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    )
  })

  it('handles 429 rate-limit and 403 inactive account errors from BFF', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '900' }),
      json: async () => ({
        error: { code: 'RATE_LIMITED', message: 'Too many login attempts.' },
      }),
    })

    await expect(
      loginWithEmailPassword({ email: 'rate@example.test', password: 'Password123!' }),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', retryAfterMs: 900_000 })

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 403,
      headers: new Headers(),
      json: async () => ({
        error: { code: 'PROFILE_INACTIVE', message: 'User account is inactive.' },
      }),
    })

    await expect(
      loginWithEmailPassword({ email: 'inactive@example.test', password: 'Password123!' }),
    ).rejects.toBeInstanceOf(AuthModuleError)
  })

  it('restores session via GET /api/auth/session and returns null on 401', async () => {
    mockFetch.mockResolvedValueOnce({ status: 401, ok: false })
    expect(await getCurrentAuthenticatedUser()).toBeNull()

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        user: { id: 'u-1', role: 'employee', is_active: true },
        session: { userId: 'u-1', email: 'emp@example.test', expiresAt: Date.now() + 10000 },
      }),
    })
    const restored = await getCurrentAuthenticatedUser()
    expect(restored?.user.id).toBe('u-1')
  })

  it('calls POST /api/auth/logout and POST /api/auth/forgot-password', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true })
    await requestPasswordReset({
      email: 'employee@example.test',
      redirectTo: 'http://localhost/reset-password',
    })
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/auth/forgot-password',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )

    mockFetch.mockResolvedValueOnce({ ok: true })
    await logout()
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })

  it('disables browser token persistence in supabase.ts and removes mock auth', () => {
    expect(supabaseClientSource).toContain('persistSession: false')
    expect(supabaseClientSource).toContain('/api/supabase')
    expect(loginPageSource).toContain('useLoginMutation')
    expect(loginPageSource).not.toContain('mockLoginSubmit')
    expect(routerSource).toContain('element: <AcceptInvitePage />')
    expect(routerSource).toContain('element: <ResetPasswordPage />')
    expect(acceptInvitePageSource).toContain('/api/auth/accept-invite')
    expect(resetPasswordPageSource).toContain('/api/auth/accept-invite')
  })

  it('detects invite and recovery tokens in URL hash/query so ProtectedRoute does not bounce to /login', () => {
    expect(
      detectAuthRedirectTarget('', '#access_token=abc&refresh_token=def&type=invite'),
    ).toEqual({
      targetPath: '/accept-invite',
      destination: '/accept-invite#access_token=abc&refresh_token=def&type=invite',
    })

    expect(
      detectAuthRedirectTarget('?token_hash=th_123&type=invite', ''),
    ).toEqual({
      targetPath: '/accept-invite',
      destination: '/accept-invite?token_hash=th_123&type=invite',
    })

    expect(
      detectAuthRedirectTarget('?code=pkce_123', ''),
    ).toEqual({
      targetPath: '/accept-invite',
      destination: '/accept-invite?code=pkce_123',
    })

    expect(
      detectAuthRedirectTarget('', '#access_token=abc&refresh_token=def&type=recovery'),
    ).toEqual({
      targetPath: '/reset-password',
      destination: '/reset-password#access_token=abc&refresh_token=def&type=recovery',
    })

    expect(detectAuthRedirectTarget('', '')).toBeNull()
  })
})
