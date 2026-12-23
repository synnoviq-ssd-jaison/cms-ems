import type { EmailOtpType } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export interface AuthRedirectTarget {
  targetPath: '/accept-invite' | '/reset-password'
  destination: string
}

const INVITE_LIKE_TYPES = new Set(['invite', 'signup', 'magiclink'])
const VALID_OTP_TYPES = new Set<EmailOtpType>([
  'invite',
  'recovery',
  'signup',
  'magiclink',
  'email_change',
  'email',
])

/**
 * Detects Supabase Auth invite or password-recovery tokens/params in the URL
 * so unauthenticated route guards forward to the Set Password / Reset Password
 * page with tokens intact instead of bouncing to /login.
 */
export function detectAuthRedirectTarget(
  search: string,
  hash: string,
): AuthRedirectTarget | null {
  const normalizedHash = hash.startsWith('#') ? hash.slice(1) : hash
  const hashParams = new URLSearchParams(normalizedHash)
  const searchParams = new URLSearchParams(search)

  const type = (
    hashParams.get('type') ??
    searchParams.get('type') ??
    ''
  )
    .trim()
    .toLowerCase()

  const hasAuthToken = Boolean(
    hashParams.get('access_token') ||
      searchParams.get('access_token') ||
      searchParams.get('token_hash') ||
      searchParams.get('code'),
  )

  if (!hasAuthToken && !INVITE_LIKE_TYPES.has(type) && type !== 'recovery') {
    return null
  }

  const targetPath: '/accept-invite' | '/reset-password' =
    type === 'recovery' ? '/reset-password' : '/accept-invite'

  return {
    targetPath,
    destination: `${targetPath}${search}${hash}`,
  }
}

/**
 * Establishes an in-memory Supabase session from invite/recovery URL parameters
 * when detectSessionInUrl is disabled for BFF cookie security.
 */
export async function establishAuthSessionFromUrl(
  search: string,
  hash: string,
): Promise<{ ok: boolean; errorMessage?: string }> {
  const normalizedHash = hash.startsWith('#') ? hash.slice(1) : hash
  const hashParams = new URLSearchParams(normalizedHash)
  const searchParams = new URLSearchParams(search)

  const accessToken = hashParams.get('access_token') ?? searchParams.get('access_token')
  const refreshToken = hashParams.get('refresh_token') ?? searchParams.get('refresh_token')

  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    })
    if (error) {
      return { ok: false, errorMessage: error.message }
    }
    return { ok: true }
  }

  const tokenHash = searchParams.get('token_hash')
  const rawType = (searchParams.get('type') ?? '').trim().toLowerCase() as EmailOtpType
  if (tokenHash && VALID_OTP_TYPES.has(rawType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: rawType,
    })
    if (error) {
      return { ok: false, errorMessage: error.message }
    }
    return { ok: true }
  }

  const code = searchParams.get('code')
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      return { ok: false, errorMessage: error.message }
    }
    return { ok: true }
  }

  return { ok: true }
}
