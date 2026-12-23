import { clearSessionCookie, parseSessionCookie } from '../../_shared/cookies'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import { getValidSession, type BffEnv } from '../../_shared/session'

export const onRequestGet: PagesFunction<BffEnv> = async ({ request, env }) => {
  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  const isHttps = new URL(request.url).protocol === 'https:'

  if (!sessionId) {
    return errorResponse('UNAUTHORIZED', 'No active session.', 401)
  }

  const result = await getValidSession(env, sessionId)
  if (!result.ok) {
    return errorResponse(result.code, result.message, result.status, {
      'Set-Cookie': clearSessionCookie(isHttps),
    })
  }

  return jsonNoStore({
    user: result.profile,
    session: {
      userId: result.profile.id,
      email: result.profile.email,
      expiresAt: result.session.expiresAt,
    },
  })
}
