import { parseSessionCookie } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import {
  runDelayScanner,
  validateDelayScannerEnv,
  type DelayScannerEnv,
  type DelayScannerSummary,
} from '../../_shared/delay-scanner'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import { getValidSession, type BffEnv } from '../../_shared/session'
import { timingSafeSecretEqual } from '../../_shared/timing-safe'

export type ScanDelaysEnv = BffEnv &
  Partial<DelayScannerEnv> & {
    CRON_SECRET?: string
  }

export interface ScanDelaysDeps {
  getSession?: typeof getValidSession
  runScanner?: (env: DelayScannerEnv) => Promise<DelayScannerSummary>
}

const AUTHORIZED_TRIGGER_ROLES = new Set(['director', 'system_manager'])

async function isAuthorizedTrigger(
  request: Request,
  env: ScanDelaysEnv,
  deps?: ScanDelaysDeps,
): Promise<boolean> {
  const authHeader = request.headers.get('Authorization')
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (await timingSafeSecretEqual(bearerToken, env.CRON_SECRET)) {
    return true
  }

  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return false
  }

  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  if (!sessionId) {
    return false
  }

  const resolveSession = deps?.getSession ?? getValidSession
  const sessionResult = await resolveSession(env, sessionId)
  if (!sessionResult.ok) {
    return false
  }

  return (
    sessionResult.profile.is_active === true &&
    AUTHORIZED_TRIGGER_ROLES.has(sessionResult.profile.role)
  )
}

export async function handleScanDelaysPost(
  request: Request,
  env: ScanDelaysEnv,
  deps?: ScanDelaysDeps,
): Promise<Response> {
  const authorized = await isAuthorizedTrigger(request, env, deps)
  if (!authorized) {
    return errorResponse(
      'UNAUTHORIZED',
      'Director, System Manager, or valid CRON_SECRET required.',
      401,
    )
  }

  const envCheck = validateDelayScannerEnv(env, { requireAnonKey: true })
  if (!envCheck.ok) {
    return errorResponse('CONFIG_ERROR', envCheck.issues.join(' '), 500)
  }

  const executeScanner = deps?.runScanner ?? runDelayScanner
  try {
    const summary = await executeScanner({
      ...env,
      SUPABASE_URL: env.SUPABASE_URL.trim(),
      SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY.trim(),
      SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    })
    return jsonNoStore(summary, 200)
  } catch (err) {
    const errorType = err instanceof Error ? err.name : 'UnknownError'
    console.error('[api/audit/scan-delays] scanner failed', JSON.stringify({ errorType }))
    return errorResponse('SCANNER_ERROR', 'Delay scanner execution failed.', 500)
  }
}

export const onRequestPost: PagesFunction<ScanDelaysEnv> = async ({ request, env }) =>
  handleScanDelaysPost(request, env)
