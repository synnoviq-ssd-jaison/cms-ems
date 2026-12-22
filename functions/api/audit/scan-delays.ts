import { parseSessionCookie } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import { runDelayScanner, type DelayScannerEnv } from '../../_shared/delay-scanner'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import { getValidSession, type BffEnv } from '../../_shared/session'

export type ScanDelaysEnv = BffEnv &
  Partial<DelayScannerEnv> & {
    CRON_SECRET?: string
  }

async function isAuthorizedTrigger(request: Request, env: ScanDelaysEnv): Promise<boolean> {
  const authHeader = request.headers.get('Authorization')
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (env.CRON_SECRET && env.CRON_SECRET.trim() && bearerToken === env.CRON_SECRET.trim()) {
    return true
  }

  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return false
  }

  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  if (!sessionId) {
    return false
  }

  const sessionResult = await getValidSession(env, sessionId)
  if (!sessionResult.ok) {
    return false
  }

  return sessionResult.session.role === 'director' || sessionResult.session.role === 'system_manager'
}

export const onRequestPost: PagesFunction<ScanDelaysEnv> = async ({ request, env }) => {
  const authorized = await isAuthorizedTrigger(request, env)
  if (!authorized) {
    return errorResponse('UNAUTHORIZED', 'Director, System Manager, or valid CRON_SECRET required.', 401)
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return errorResponse(
      'CONFIG_ERROR',
      'Missing SUPABASE_URL, SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY for delay scanner.',
      500,
    )
  }

  const summary = await runDelayScanner({
    ...env,
    SUPABASE_URL: env.SUPABASE_URL,
    SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
  })

  return jsonNoStore(summary, 200)
}
