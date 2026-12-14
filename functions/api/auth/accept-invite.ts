import { validateOrigin } from '../../_shared/csrf'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import type { BffEnv } from '../../_shared/session'

export const onRequestPost: PagesFunction<BffEnv> = async ({ request, env }) => {
  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
  }

  let body: { password?: string; access_token?: string }
  try {
    body = (await request.json()) as { password?: string; access_token?: string }
  } catch {
    return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', 400)
  }

  if (!body.password || body.password.length < 8) {
    return errorResponse('VALIDATION_ERROR', 'Password must be at least 8 characters.', 400)
  }

  if (!body.access_token) {
    return errorResponse('UNAUTHORIZED', 'Valid invitation token is required.', 401)
  }

  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${body.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: body.password }),
  })

  if (!res.ok) {
    return errorResponse('INVITE_ACCEPT_FAILED', 'Unable to activate account.', res.status)
  }

  return jsonNoStore({ ok: true })
}
