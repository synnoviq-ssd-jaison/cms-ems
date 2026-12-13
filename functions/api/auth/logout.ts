import { clearSessionCookie, parseSessionCookie } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import type { BffEnv, StoredSession } from '../../_shared/session'

export const onRequestPost: PagesFunction<BffEnv> = async ({ request, env }) => {
  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
  }

  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  const isHttps = new URL(request.url).protocol === 'https:'

  if (sessionId) {
    const stub = env.AUTH_SESSION_STORE.get(env.AUTH_SESSION_STORE.idFromName(sessionId))
    const getRes = await stub.fetch('https://do.internal/get')
    if (getRes.ok) {
      const { session } = (await getRes.json()) as { session: StoredSession | null }
      if (session?.accessToken) {
        await fetch(`${env.SUPABASE_URL}/auth/v1/logout`, {
          method: 'POST',
          headers: {
            apikey: env.SUPABASE_ANON_KEY,
            Authorization: `Bearer ${session.accessToken}`,
          },
        })
      }
    }
    await stub.fetch('https://do.internal/revoke', { method: 'DELETE' })
  }

  return jsonNoStore({ ok: true }, 200, {
    'Set-Cookie': clearSessionCookie(isHttps),
  })
}
