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

  let safeRedirectTo: string | undefined
  if (body.redirectTo?.trim()) {
    let parsedRedirect: URL
    try {
      parsedRedirect = new URL(body.redirectTo.trim())
    } catch {
      return errorResponse('VALIDATION_ERROR', 'Invalid redirectTo URL.', 400)
    }

    const requestOrigin = new URL(request.url).origin
    const allowedOrigins = new Set<string>([requestOrigin])
    if (env.APP_ORIGIN?.trim()) {
      try {
        allowedOrigins.add(new URL(env.APP_ORIGIN.trim()).origin)
      } catch {
      }
    }

    if (
      !allowedOrigins.has(parsedRedirect.origin) ||
      (parsedRedirect.pathname !== '/accept-invite' &&
        parsedRedirect.pathname !== '/reset-password')
    ) {
      return errorResponse('VALIDATION_ERROR', 'redirectTo URL is not allowed.', 400)
    }

    safeRedirectTo = parsedRedirect.toString()
  }

  const recoverUrl = safeRedirectTo
    ? `${env.SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(safeRedirectTo)}`
    : `${env.SUPABASE_URL}/auth/v1/recover`

  const res = await fetch(recoverUrl, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      redirect_to: safeRedirectTo,
    }),
  })

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as {
      msg?: string
      error_description?: string
      message?: string
      error?: string
    } | null
    const upstreamMsg =
      errBody?.msg ||
      errBody?.error_description ||
      errBody?.message ||
      errBody?.error ||
      ''
    const detail = upstreamMsg
      ? `Unable to send password reset email: ${upstreamMsg} (HTTP ${res.status})`
      : `Unable to send password reset email (HTTP ${res.status}).`
    return errorResponse('RECOVER_FAILED', detail, res.status)
  }

  return jsonNoStore({ ok: true })
}
