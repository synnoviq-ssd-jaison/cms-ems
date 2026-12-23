import { parseSessionCookie } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import { errorResponse } from '../../_shared/responses'
import { getValidSession, type BffEnv } from '../../_shared/session'

const ALLOWED_PREFIXES = ['/rest/v1/', '/storage/v1/', '/functions/v1/admin-invite-user']

export function isAllowedSupabasePath(path: string): boolean {
  if (path.includes('..') || path.startsWith('/auth/v1/admin')) {
    return false
  }
  return ALLOWED_PREFIXES.some((prefix) => path.startsWith(prefix))
}

export const onRequest: PagesFunction<BffEnv> = async ({ request, env, params }) => {
  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
  }

  const segments = Array.isArray(params.path) ? params.path.join('/') : String(params.path ?? '')
  const upstreamPath = `/${segments}`

  if (!isAllowedSupabasePath(upstreamPath)) {
    return errorResponse('FORBIDDEN_PATH', 'Requested upstream path is not permitted.', 403)
  }

  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  if (!sessionId) {
    return errorResponse('UNAUTHORIZED', 'Authentication required.', 401)
  }

  const sessionResult = await getValidSession(env, sessionId)
  if (!sessionResult.ok) {
    return errorResponse(sessionResult.code, sessionResult.message, sessionResult.status)
  }

  const url = new URL(request.url)
  const targetUrl = `${env.SUPABASE_URL}${upstreamPath}${url.search}`

  const headers = new Headers()
  headers.set('apikey', env.SUPABASE_ANON_KEY)
  headers.set('Authorization', `Bearer ${sessionResult.session.accessToken}`)

  const contentType = request.headers.get('Content-Type')
  if (contentType) {
    headers.set('Content-Type', contentType)
  }

  const prefer = request.headers.get('Prefer')
  if (prefer) {
    headers.set('Prefer', prefer)
  }

  const accept = request.headers.get('Accept')
  if (accept) {
    headers.set('Accept', accept)
  }

  const range = request.headers.get('Range')
  if (range) {
    headers.set('Range', range)
  }

  const upstreamRes = await fetch(targetUrl, {
    method: request.method,
    headers,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
  })

  const responseHeaders = new Headers(upstreamRes.headers)
  responseHeaders.set('Cache-Control', 'no-store')

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: responseHeaders,
  })
}
