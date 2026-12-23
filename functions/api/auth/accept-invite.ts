import { validateOrigin } from '../../_shared/csrf'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import type { BffEnv } from '../../_shared/session'

export const onRequestGet: PagesFunction<BffEnv> = async ({ request, env }) => {
  const url = new URL(request.url)
  const tokenHash = url.searchParams.get('token_hash')?.trim() ?? ''
  const otpType = url.searchParams.get('type')?.trim().toLowerCase() ?? ''

  const authHeader = request.headers.get('Authorization')
  let accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (!accessToken && tokenHash && otpType) {
    const verifyRes = await fetch(`${env.SUPABASE_URL}/auth/v1/verify`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token_hash: tokenHash,
        type: otpType,
      }),
    })
    if (!verifyRes.ok) {
      const errBody = (await verifyRes.json().catch(() => null)) as {
        msg?: string
        error_description?: string
        message?: string
      } | null
      const msg =
        errBody?.msg || errBody?.error_description || errBody?.message || 'Invalid or expired token.'
      return errorResponse('INVITE_TOKEN_INVALID', msg, verifyRes.status)
    }
    const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
      access_token?: string
    }
    accessToken = verifyJson.access_token ?? ''
  }

  if (!accessToken) {
    return errorResponse('UNAUTHORIZED', 'Valid invitation token is required.', 401)
  }

  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
  })

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as {
      msg?: string
      error_description?: string
      message?: string
    } | null
    const msg = errBody?.msg || errBody?.error_description || errBody?.message || 'Invalid or expired token.'
    return errorResponse('INVITE_TOKEN_INVALID', msg, res.status)
  }

  const user = (await res.json().catch(() => ({}))) as {
    id?: string
    email?: string
  }
  if (!user.id || !user.email) {
    return errorResponse('INVITE_TOKEN_INVALID', 'Invited user profile not found.', 401)
  }

  const profileRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/users?select=is_active&id=eq.${encodeURIComponent(user.id)}&limit=1`,
    {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )
  if (profileRes.ok) {
    const rows = (await profileRes.json().catch(() => [])) as Array<{ is_active?: boolean }>
    if (rows.length > 0 && rows[0]?.is_active === false) {
      return errorResponse(
        'PROFILE_INACTIVE',
        'Your account has been deactivated by an administrator. Contact your Director for access.',
        403,
      )
    }
  }

  return jsonNoStore({
    ok: true,
    access_token: tokenHash ? accessToken : undefined,
    user: {
      id: user.id,
      email: user.email,
    },
  })
}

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
    const errBody = (await res.json().catch(() => null)) as {
      msg?: string
      error_description?: string
      message?: string
    } | null
    const msg =
      errBody?.msg || errBody?.error_description || errBody?.message || 'Unable to activate account.'
    return errorResponse('INVITE_ACCEPT_FAILED', msg, res.status)
  }

  return jsonNoStore({ ok: true })
}
