import { clearSessionCookie, parseSessionCookie } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import { getValidSession, type BffEnv } from '../../_shared/session'

export const onRequestPost: PagesFunction<BffEnv> = async ({ request, env }) => {
  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
  }

  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  if (!sessionId) {
    return errorResponse('UNAUTHORIZED', 'Authentication required.', 401)
  }

  const sessionResult = await getValidSession(env, sessionId)
  if (!sessionResult.ok) {
    return errorResponse(sessionResult.code, sessionResult.message, sessionResult.status)
  }

  let body: { password?: string }
  try {
    body = (await request.json()) as { password?: string }
  } catch {
    return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', 400)
  }

  if (!body.password || body.password.length < 8) {
    return errorResponse('VALIDATION_ERROR', 'Password must be at least 8 characters.', 400)
  }

  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${sessionResult.session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: body.password }),
  })

  if (!res.ok) {
    return errorResponse('RESET_FAILED', 'Unable to update password.', res.status)
  }

  const stub = env.AUTH_SESSION_STORE.get(env.AUTH_SESSION_STORE.idFromName(sessionId))
  await stub.fetch('https://do.internal/revoke', { method: 'DELETE' })

  const isHttps = new URL(request.url).protocol === 'https:'
  return jsonNoStore({ ok: true }, 200, {
    'Set-Cookie': clearSessionCookie(isHttps),
  })
}
