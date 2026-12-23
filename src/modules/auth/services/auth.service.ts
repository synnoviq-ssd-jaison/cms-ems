import { clearLegacyBrowserTokens, supabase } from '@/lib/supabase'
import {
  AuthModuleError,
  type AcceptInvitePayload,
  type AuthErrorCode,
  type AuthSession,
  type ForgotPasswordPayload,
  type LoginCredentials,
  type ResetPasswordPayload,
  type UserProfile,
} from '@/modules/auth/types/auth.types'

export interface AuthResult {
  user: UserProfile
  session: AuthSession
}

interface BffErrorBody {
  error?: {
    code?: string
    message?: string
  }
}

function getStatusFallbackMessage(status: number, defaultMessage: string): string {
  if (status === 401) {
    return 'Invalid email or password.'
  }
  if (status === 403) {
    return 'Access or request validation failed.'
  }
  if (status === 429) {
    return 'Too many login attempts. Please try again later.'
  }
  if (status >= 500) {
    return 'Server error. Please try again later.'
  }
  return defaultMessage
}

async function parseBffError(response: Response, fallbackMessage: string): Promise<AuthModuleError> {
  let code: AuthErrorCode = 'UNKNOWN_ERROR'
  let message = getStatusFallbackMessage(response.status, fallbackMessage)

  try {
    const body = (await response.json()) as BffErrorBody
    if (body.error?.message) {
      message = body.error.message
    }
    if (body.error?.code) {
      code = body.error.code as AuthErrorCode
    }
  } catch {
  }

  const retryAfterHeader = response.headers.get('Retry-After')
  const retryAfterMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : undefined

  return new AuthModuleError(code, message, retryAfterMs)
}

export async function fetchUserProfile(userId: string): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('users')
    .select('id, email, full_name, role, is_active, department, daily_capacity_hrs, gender_category, created_at, updated_at')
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
  clearLegacyBrowserTokens()

  let response: Response
  try {
    response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        email: credentials.email.trim(),
        password: credentials.password,
      }),
    })
  } catch {
    throw new AuthModuleError('UNKNOWN_ERROR', 'Unable to connect to the server.')
  }

  if (!response.ok) {
    throw await parseBffError(response, 'Invalid email or password.')
  }

  return (await response.json()) as AuthResult
}

export async function logout(): Promise<void> {
  clearLegacyBrowserTokens()
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  })

  if (!response.ok) {
    throw await parseBffError(response, 'Unable to sign out.')
  }
}

export async function requestPasswordReset(payload: ForgotPasswordPayload): Promise<void> {
  const redirectTo =
    payload.redirectTo ??
    (typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined)

  const response = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      email: payload.email.trim(),
      redirectTo,
    }),
  })

  if (!response.ok) {
    throw await parseBffError(response, 'Unable to send password reset email.')
  }
}

export async function resetPassword(payload: ResetPasswordPayload): Promise<void> {
  const response = await fetch('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ password: payload.password }),
  })

  if (!response.ok) {
    throw await parseBffError(response, 'Unable to reset password.')
  }
}

export async function acceptInvite(
  payload: AcceptInvitePayload & { access_token?: string },
): Promise<void> {
  const response = await fetch('/api/auth/accept-invite', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      password: payload.password,
      access_token: payload.access_token,
    }),
  })

  if (!response.ok) {
    throw await parseBffError(response, 'Unable to accept invitation.')
  }
}

export async function registerPublicUser(): Promise<never> {
  throw new AuthModuleError('PUBLIC_SIGNUP_DISABLED', 'Public registration is disabled. Invite-only access.')
}

export async function getCurrentAuthenticatedUser(): Promise<AuthResult | null> {
  clearLegacyBrowserTokens()

  const response = await fetch('/api/auth/session', {
    method: 'GET',
    credentials: 'include',
  })

  if (response.status === 401) {
    return null
  }

  if (!response.ok) {
    throw await parseBffError(response, 'Unable to verify session.')
  }

  return (await response.json()) as AuthResult
}
