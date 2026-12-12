import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AuthModuleError,
  EIGHT_HOURS_MS,
  LoginRateLimiter,
  getDashboardPathForRole,
  hasRequiredRole,
  isSessionExpired,
  loginSchema,
  registerPublicUser,
  resetPasswordSchema,
} from '@/modules/auth'

const mockSignInWithPassword = vi.fn()
const mockSignOut = vi.fn()
const mockResetPasswordForEmail = vi.fn()
const mockUpdateUser = vi.fn()
const mockGetSession = vi.fn()
const mockMaybeSingle = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      signOut: (...args: unknown[]) => mockSignOut(...args),
      resetPasswordForEmail: (...args: unknown[]) => mockResetPasswordForEmail(...args),
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      getSession: (...args: unknown[]) => mockGetSession(...args),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: (...args: unknown[]) => mockMaybeSingle(...args),
        }),
      }),
    }),
  },
}))

import { loginWithEmailPassword, logout, requestPasswordReset } from '@/modules/auth/services/auth.service'

describe('auth module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSignOut.mockResolvedValue({ error: null })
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

  it('enforces login rate limiting after 5 failed attempts', () => {
    const limiter = new LoginRateLimiter()
    const email = 'rate.limit@example.test'
    const baseTime = 1_000_000

    for (let i = 0; i < 4; i++) {
      expect(limiter.check(email, baseTime).allowed).toBe(true)
      expect(limiter.recordFailure(email, baseTime).locked).toBe(false)
    }

    expect(limiter.recordFailure(email, baseTime).locked).toBe(true)
    expect(limiter.check(email, baseTime + 1000).allowed).toBe(false)

    limiter.reset(email)
    expect(limiter.check(email, baseTime + 1000).allowed).toBe(true)
  })

  it('enforces eight-hour session expiry', () => {
    const start = 1_700_000_000_000
    const expiresAt = start + EIGHT_HOURS_MS

    expect(isSessionExpired(expiresAt, start + EIGHT_HOURS_MS - 1)).toBe(false)
    expect(isSessionExpired(expiresAt, start + EIGHT_HOURS_MS)).toBe(true)
    expect(isSessionExpired(null, start)).toBe(true)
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

  it('logs in active user with valid public.users profile', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: 'synth-user-1', email: 'director@example.test' } },
      error: null,
    })
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: 'synth-user-1',
        email: 'director@example.test',
        full_name: 'Synthetic Director',
        role: 'director',
        is_active: true,
      },
      error: null,
    })

    const result = await loginWithEmailPassword({
      email: 'director@example.test',
      password: 'Password123!',
    })

    expect(result.user.role).toBe('director')
    expect(result.session.userId).toBe('synth-user-1')
  })

  it('rejects inactive user profiles and signs out', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: 'synth-user-2', email: 'inactive@example.test' } },
      error: null,
    })
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: 'synth-user-2',
        email: 'inactive@example.test',
        full_name: 'Inactive User',
        role: 'employee',
        is_active: false,
      },
      error: null,
    })

    await expect(
      loginWithEmailPassword({ email: 'inactive@example.test', password: 'Password123!' }),
    ).rejects.toBeInstanceOf(AuthModuleError)
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  it('rejects missing user profiles and signs out', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: 'synth-user-3', email: 'missing@example.test' } },
      error: null,
    })
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: null,
    })

    await expect(
      loginWithEmailPassword({ email: 'missing@example.test', password: 'Password123!' }),
    ).rejects.toMatchObject({ code: 'PROFILE_NOT_FOUND' })
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  it('supports logout and password reset requests', async () => {
    mockResetPasswordForEmail.mockResolvedValue({ error: null })
    await requestPasswordReset({ email: 'employee@example.test', redirectTo: 'http://localhost/reset-password' })
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith('employee@example.test', {
      redirectTo: 'http://localhost/reset-password',
    })

    await logout()
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })
})
