import { buildSessionCookie, EIGHT_HOURS_SECONDS } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import { fetchActiveProfile, type BffEnv } from '../../_shared/session'

export const onRequestPost: PagesFunction<BffEnv> = async ({ request, env }) => {
  let step = 'init'
  try {
    step = 'csrf'
    if (!validateOrigin(request, env.APP_ORIGIN)) {
      return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
    }

  let body: { email?: string; password?: string }
  try {
    body = (await request.json()) as { email?: string; password?: string }
  } catch {
    return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', 400)
  }

  const email = body.email?.trim().toLowerCase() ?? ''
  const password = body.password ?? ''

  if (!email || !password) {
    return errorResponse('VALIDATION_ERROR', 'Email and password are required.', 400)
  }

  const clientIp = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  const rateKey = `${email}:${clientIp}`
  const rateStub = env.AUTH_RATE_LIMIT.get(env.AUTH_RATE_LIMIT.idFromName(rateKey))

  step = 'rate_check'
  const checkRes = await rateStub.fetch('https://do.internal/check', { method: 'POST' })
  if (checkRes.status === 429) {
    const checkData = (await checkRes.json()) as { retryAfterMs: number }
    return errorResponse(
      'RATE_LIMITED',
      'Too many login attempts. Please try again later.',
      429,
      { 'Retry-After': String(Math.ceil(checkData.retryAfterMs / 1000)) },
    )
  }

  step = 'supabase_auth'
  const anonKey = env.SUPABASE_ANON_KEY ?? ''
  const keyDigest = anonKey
    ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(anonKey))))
        .slice(0, 4)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    : 'none'
  console.log('[auth/login] diag:', JSON.stringify({
    supabaseUrl: env.SUPABASE_URL ?? null,
    hasAnonKey: Boolean(anonKey),
    anonKeyLen: anonKey.length,
    anonKeyFp: keyDigest,
  }))

  const authRes = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })

  if (!authRes.ok) {
    const errText = await authRes.text().catch(() => '')
    console.log('[auth/login] upstream error:', JSON.stringify({ status: authRes.status, body: errText.slice(0, 200) }))
    const lockoutMs = Number(env.AUTH_LOCKOUT_DURATION_MS ?? 900000)
    const failRes = await rateStub.fetch('https://do.internal/fail', {
      method: 'POST',
      body: JSON.stringify({ lockoutMs }),
    })
    if (failRes.status === 429) {
      const failData = (await failRes.json()) as { retryAfterMs: number }
      return errorResponse(
        'RATE_LIMITED',
        'Too many login attempts. Please try again later.',
        429,
        { 'Retry-After': String(Math.ceil(failData.retryAfterMs / 1000)) },
      )
    }
    return errorResponse('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
  }

  const authData = (await authRes.json()) as {
    access_token: string
    refresh_token: string
    user: { id: string; email: string }
  }

  step = 'fetch_profile'
  const profileCheck = await fetchActiveProfile(env, authData.user.id, authData.access_token)
  if (!profileCheck.ok) {
    return errorResponse(profileCheck.code, profileCheck.message, profileCheck.status)
  }

  step = 'rate_reset'
  try {
    await rateStub.fetch('https://do.internal/reset', { method: 'POST' })
  } catch (resetErr) {
    console.log('[auth/login] rate_reset warning:', resetErr instanceof Error ? resetErr.message : 'Unknown error')
  }

  const sessionId = crypto.randomUUID()
  const now = Date.now()
  const expiresAt = now + EIGHT_HOURS_SECONDS * 1000

  step = 'session_create'
  const sessionStub = env.AUTH_SESSION_STORE.get(env.AUTH_SESSION_STORE.idFromName(sessionId))
  await sessionStub.fetch('https://do.internal/create', {
    method: 'POST',
    body: JSON.stringify({
      sessionId,
      accessToken: authData.access_token,
      refreshToken: authData.refresh_token,
      userId: profileCheck.profile.id,
      email: profileCheck.profile.email,
      createdAt: now,
      expiresAt,
    }),
  })

  const isHttps = new URL(request.url).protocol === 'https:'
  return jsonNoStore(
    {
      user: profileCheck.profile,
      session: {
        userId: profileCheck.profile.id,
        email: profileCheck.profile.email,
        expiresAt,
      },
    },
    200,
    { 'Set-Cookie': buildSessionCookie(sessionId, isHttps) },
  )
  } catch (err) {
    console.log('[auth/login] runtime error:', step, err instanceof Error ? err.message : 'Unknown error')
    return errorResponse('INTERNAL_ERROR', 'Authentication service error.', 500, { 'X-Auth-Step': step })
  }
}
