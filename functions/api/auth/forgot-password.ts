import { validateOrigin } from '../../_shared/csrf'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import type { BffEnv } from '../../_shared/session'

export const onRequestPost: PagesFunction<BffEnv> = async ({ request, env }) => {
  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
  }

  let body: { email?: string; redirectTo?: string }
  try {
    body = (await request.json()) as { email?: string; redirectTo?: string }
  } catch {
    return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', 400)
  }

  const email = body.email?.trim()
  if (!email) {
    return errorResponse('VALIDATION_ERROR', 'Email is required.', 400)
  }

  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/recover`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      redirect_to: body.redirectTo,
    }),
  })

  if (!res.ok) {
    return errorResponse('RECOVER_FAILED', 'Unable to send password reset email.', res.status)
  }

  return jsonNoStore({ ok: true })
}
