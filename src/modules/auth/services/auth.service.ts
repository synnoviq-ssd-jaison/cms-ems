import { supabase } from '@/lib/supabase'
import {
  AuthModuleError,
  type AcceptInvitePayload,
  type AuthSession,
  type ForgotPasswordPayload,
  type LoginCredentials,
  type ResetPasswordPayload,
  type UserProfile,
} from '@/modules/auth/types/auth.types'
import { loginRateLimiter } from '@/modules/auth/utils/rate-limiter'
import {
  clearSessionStart,
  getSessionExpiresAt,
  isSessionExpired,
  recordSessionStart,
} from '@/modules/auth/utils/session-expiry'

export interface AuthResult {
  user: UserProfile
  session: AuthSession
}

export async function fetchUserProfile(userId: string): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('users')
    .select('id, email, full_name, role, is_active, department, daily_capacity_hrs, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    throw new AuthModuleError('UNKNOWN_ERROR', error.message)
  }

  if (!data) {
    throw new AuthModuleError('PROFILE_NOT_FOUND', 'User profile not found.')
  }

  if (!data.is_active) {
    throw new AuthModuleError('PROFILE_INACTIVE', 'User account is inactive.')
  }

  return data as UserProfile
}

export async function loginWithEmailPassword(credentials: LoginCredentials): Promise<AuthResult> {
  const rateCheck = loginRateLimiter.check(credentials.email)
  if (!rateCheck.allowed) {
    throw new AuthModuleError(
      'RATE_LIMITED',
      'Too many login attempts. Please try again later.',
      rateCheck.retryAfterMs,
    )
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: credentials.email.trim(),
    password: credentials.password,
  })

  if (error || !data.user) {
    const failure = loginRateLimiter.recordFailure(credentials.email)
    if (failure.locked) {
      throw new AuthModuleError(
        'RATE_LIMITED',
        'Too many login attempts. Please try again later.',
        failure.retryAfterMs,
      )
    }
    throw new AuthModuleError('INVALID_CREDENTIALS', error?.message ?? 'Invalid email or password.')
  }

  try {
    const profile = await fetchUserProfile(data.user.id)
    loginRateLimiter.reset(credentials.email)
    const expiresAt = recordSessionStart()
    return {
      user: profile,
      session: {
        userId: profile.id,
        email: profile.email,
        expiresAt,
      },
    }
  } catch (err) {
    await supabase.auth.signOut()
    clearSessionStart()
    throw err
  }
}

export async function logout(): Promise<void> {
  clearSessionStart()
  const { error } = await supabase.auth.signOut()
  if (error) {
    throw new AuthModuleError('UNKNOWN_ERROR', error.message)
  }
}

export async function requestPasswordReset(payload: ForgotPasswordPayload): Promise<void> {
  const redirectTo =
    payload.redirectTo ??
    (typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined)

  const { error } = await supabase.auth.resetPasswordForEmail(payload.email.trim(), {
    redirectTo,
  })

  if (error) {
    throw new AuthModuleError('UNKNOWN_ERROR', error.message)
  }
}

export async function resetPassword(payload: ResetPasswordPayload): Promise<void> {
  const { error } = await supabase.auth.updateUser({
    password: payload.password,
  })

  if (error) {
    throw new AuthModuleError('UNKNOWN_ERROR', error.message)
  }
}

export async function acceptInvite(payload: AcceptInvitePayload): Promise<AuthResult> {
  const { data, error } = await supabase.auth.updateUser({
    password: payload.password,
  })

  if (error || !data.user) {
    throw new AuthModuleError('UNKNOWN_ERROR', error?.message ?? 'Unable to accept invitation.')
  }

  const profile = await fetchUserProfile(data.user.id)
  const expiresAt = recordSessionStart()

  return {
    user: profile,
    session: {
      userId: profile.id,
      email: profile.email,
      expiresAt,
    },
  }
}

export async function registerPublicUser(): Promise<never> {
  throw new AuthModuleError('PUBLIC_SIGNUP_DISABLED', 'Public registration is disabled. Invite-only access.')
}

export async function getCurrentAuthenticatedUser(): Promise<AuthResult | null> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) {
    throw new AuthModuleError('UNKNOWN_ERROR', sessionError.message)
  }

  const activeSession = sessionData.session
  if (!activeSession?.user) {
    clearSessionStart()
    return null
  }

  let expiresAt = getSessionExpiresAt()
  if (expiresAt === null) {
    expiresAt = recordSessionStart()
  } else if (isSessionExpired(expiresAt)) {
    await supabase.auth.signOut()
    clearSessionStart()
    throw new AuthModuleError('SESSION_EXPIRED', 'Session expired after 8 hours.')
  }

  try {
    const profile = await fetchUserProfile(activeSession.user.id)
    return {
      user: profile,
      session: {
        userId: profile.id,
        email: profile.email,
        expiresAt: expiresAt as number,
      },
    }
  } catch (err) {
    await supabase.auth.signOut()
    clearSessionStart()
    throw err
  }
}
