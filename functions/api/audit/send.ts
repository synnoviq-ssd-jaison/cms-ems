import { resolveAuthorizedEmployeeEmail } from '../../_shared/audit-employee-resolver'
import { parseSessionCookie } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import {
  AUDIT_MODULES,
  bindFetch,
  formatAuditEmailSubject,
  formatIstDbTimestamp,
  sendAuditEmail,
  type AuditModule,
  type EmailAuditEnv,
} from '../../_shared/email-audit'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import {
  fetchActiveProfile,
  getValidSession,
  type ActiveUserProfile,
  type BffEnv,
} from '../../_shared/session'

export type AuditSendEnv = BffEnv & EmailAuditEnv

export interface ValidatedAuditSendInput {
  module: AuditModule
  eventType: string
  subjectContext: string
  payload: Record<string, unknown>
  employeeEmail?: string | null
  extraRecipients?: string[]
}

export function validateAuditSendPayload(
  body: unknown,
): { ok: true; data: ValidatedAuditSendInput } | { ok: false; message: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'JSON object body is required.' }
  }

  const record = body as Record<string, unknown>
  const moduleVal = typeof record.module === 'string' ? record.module.trim().toUpperCase() : ''
  if (!AUDIT_MODULES.includes(moduleVal as AuditModule)) {
    return {
      ok: false,
      message: `Invalid module. Expected one of: ${AUDIT_MODULES.join(', ')}.`,
    }
  }

  const eventType = typeof record.eventType === 'string' ? record.eventType.trim() : ''
  if (!eventType) {
    return { ok: false, message: 'eventType is required.' }
  }

  const subjectContext =
    typeof record.subjectContext === 'string' ? record.subjectContext.trim() : ''
  if (!subjectContext) {
    return { ok: false, message: 'subjectContext is required.' }
  }

  const payload =
    record.payload && typeof record.payload === 'object' && !Array.isArray(record.payload)
      ? (record.payload as Record<string, unknown>)
      : {}

  const employeeEmail =
    typeof record.employeeEmail === 'string' ? record.employeeEmail.trim() : null

  const extraRecipients = Array.isArray(record.extraRecipients)
    ? record.extraRecipients.filter((item): item is string => typeof item === 'string')
    : undefined

  return {
    ok: true,
    data: {
      module: moduleVal as AuditModule,
      eventType,
      subjectContext,
      payload,
      employeeEmail,
      extraRecipients,
    },
  }
}

export interface AuthenticatedAuditActor {
  accessToken: string
  actorEmail: string
  profile: ActiveUserProfile
}

async function resolveAuthFromRequest(
  request: Request,
  env: AuditSendEnv,
): Promise<
  | { ok: true; auth: AuthenticatedAuditActor }
  | { ok: false; status: number; code: string; message: string }
> {
  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  if (sessionId) {
    const sessionResult = await getValidSession(env, sessionId)
    if (!sessionResult.ok) {
      return sessionResult
    }
    return {
      ok: true,
      auth: {
        accessToken: sessionResult.session.accessToken,
        actorEmail: sessionResult.profile.email,
        profile: sessionResult.profile,
      },
    }
  }

  const authHeader = request.headers.get('Authorization')
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!bearerToken) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Authentication required.' }
  }

  const safeFetch = bindFetch()
  const userRes = await safeFetch(`${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/user`, {
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${bearerToken}`,
    },
  })
  if (!userRes.ok) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Invalid or expired token.' }
  }
  const userJson = (await userRes.json().catch(() => ({}))) as { id?: string; email?: string }
  if (!userJson.id || !userJson.email) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'User profile not found.' }
  }

  const profileCheck = await fetchActiveProfile(env, userJson.id, bearerToken)
  if (!profileCheck.ok) {
    return profileCheck
  }

  return {
    ok: true,
    auth: {
      accessToken: bearerToken,
      actorEmail: profileCheck.profile.email,
      profile: profileCheck.profile,
    },
  }
}

async function logResolutionFailure(params: {
  env: AuditSendEnv
  auth: AuthenticatedAuditActor
  data: ValidatedAuditSendInput
  reason: string
  isAuthorizationDenial?: boolean
  fetchFn?: typeof fetch
}): Promise<string | null> {
  const { env, auth, data, reason, isAuthorizationDenial = false } = params
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return null
  }
  const safeFetch = bindFetch(params.fetchFn)
  const now = new Date()
  // Never mirror spoofed event types, subject contexts, or arbitrary payloads on 403 denials.
  const logModule: AuditModule = isAuthorizationDenial ? 'SYSTEM_AUDIT' : data.module
  const logEventType = isAuthorizationDenial
    ? 'AUDIT_AUTHORIZATION_DENIED'
    : data.eventType.trim().toUpperCase()
  const logSubjectContext = isAuthorizationDenial
    ? 'Unauthorized audit request rejected'
    : data.subjectContext
  const logPayload: Record<string, unknown> = isAuthorizationDenial
    ? {
        requested_module: data.module,
        requested_event_type: data.eventType.trim().toUpperCase(),
      }
    : data.payload
  const subject = formatAuditEmailSubject({
    module: logModule,
    eventType: logEventType,
    subjectContext: logSubjectContext,
    now,
  })
  const createdAtIst = formatIstDbTimestamp(now)

  try {
    const dbRes = await safeFetch(
      `${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/email_audit_logs`,
      {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${auth.accessToken}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          direction: 'outbound',
          module: logModule,
          event_type: logEventType,
          actor_email: auth.actorEmail,
          recipients: [],
          subject,
          payload_json: logPayload,
          provider_msg_id: null,
          delivery_status: 'failed',
          retry_count: 0,
          last_error: reason,
          created_at_ist: createdAtIst,
        }),
      },
    )
    if (!dbRes.ok) {
      return null
    }
    const inserted = (await dbRes.json().catch(() => [])) as Array<{ id?: string }>
    return typeof inserted[0]?.id === 'string' ? inserted[0].id : null
  } catch {
    return null
  }
}

/**
 * Testable core handler logic for POST /api/audit/send after request authentication
 * and payload validation. Never throws or leaks sensitive database credentials.
 */
export async function handleValidatedAuditSend(params: {
  env: AuditSendEnv
  auth: AuthenticatedAuditActor
  data: ValidatedAuditSendInput
  fetchFn?: typeof fetch
}): Promise<{ status: 200 | 403; body: Record<string, unknown> }> {
  const { env, auth, data, fetchFn } = params
  const resolution = await resolveAuthorizedEmployeeEmail({
    env,
    actor: auth.profile,
    module: data.module,
    eventType: data.eventType,
    payload: data.payload,
    suppliedEmployeeEmail: data.employeeEmail,
    fetchFn,
  })

  if (!resolution.ok) {
    const auditLogId = await logResolutionFailure({
      env,
      auth,
      data,
      reason: resolution.reason,
      isAuthorizationDenial: resolution.httpStatus === 403,
      fetchFn,
    })

    if (resolution.httpStatus === 403) {
      return {
        status: 403,
        body: {
          error: {
            code: 'FORBIDDEN',
            message: resolution.reason,
          },
          id: auditLogId,
          delivery_status: 'failed',
        },
      }
    }

    return {
      status: 200,
      body: {
        id: auditLogId,
        delivery_status: 'failed',
        retry_count: 0,
      },
    }
  }

  const result = await sendAuditEmail(
    env,
    {
      module: data.module,
      eventType: data.eventType,
      subjectContext: data.subjectContext,
      actorEmail: auth.actorEmail,
      employeeEmail: resolution.employeeEmail,
      extraRecipients: data.extraRecipients,
      payload: data.payload,
      accessToken: auth.accessToken,
    },
    fetchFn,
  )

  return {
    status: 200,
    body: {
      id: result.id,
      delivery_status: result.deliveryStatus,
      retry_count: result.retryCount,
    },
  }
}

export const onRequestPost: PagesFunction<AuditSendEnv> = async ({ request, env }) => {
  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
  }

  const authResult = await resolveAuthFromRequest(request, env)
  if (!authResult.ok) {
    return errorResponse(authResult.code, authResult.message, authResult.status)
  }

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return errorResponse('INVALID_JSON', 'Request body must be valid JSON.', 400)
  }

  const validated = validateAuditSendPayload(rawBody)
  if (!validated.ok) {
    return errorResponse('VALIDATION_ERROR', validated.message, 400)
  }

  const outcome = await handleValidatedAuditSend({
    env,
    auth: authResult.auth,
    data: validated.data,
  })

  return jsonNoStore(outcome.body, outcome.status)
}
