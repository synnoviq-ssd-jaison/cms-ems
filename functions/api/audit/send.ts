import { parseSessionCookie } from '../../_shared/cookies'
import { validateOrigin } from '../../_shared/csrf'
import {
  AUDIT_MODULES,
  sendAuditEmail,
  type AuditModule,
  type EmailAuditEnv,
} from '../../_shared/email-audit'
import { errorResponse, jsonNoStore } from '../../_shared/responses'
import { getValidSession, type BffEnv } from '../../_shared/session'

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

async function resolveAuthFromRequest(
  request: Request,
  env: AuditSendEnv,
): Promise<{ ok: true; accessToken: string; actorEmail: string } | { ok: false; status: number; code: string; message: string }> {
  const sessionId = parseSessionCookie(request.headers.get('Cookie'))
  if (sessionId) {
    const sessionResult = await getValidSession(env, sessionId)
    if (!sessionResult.ok) {
      return sessionResult
    }
    return {
      ok: true,
      accessToken: sessionResult.session.accessToken,
      actorEmail: sessionResult.session.email,
    }
  }

  const authHeader = request.headers.get('Authorization')
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!bearerToken) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Authentication required.' }
  }

  const userRes = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/user`, {
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${bearerToken}`,
    },
  })
  if (!userRes.ok) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Invalid or expired token.' }
  }
  const userJson = (await userRes.json().catch(() => ({}))) as { email?: string }
  if (!userJson.email) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'User email not found.' }
  }

  return { ok: true, accessToken: bearerToken, actorEmail: userJson.email }
}

export const onRequestPost: PagesFunction<AuditSendEnv> = async ({ request, env }) => {
  if (!validateOrigin(request, env.APP_ORIGIN)) {
    return errorResponse('CSRF_FORBIDDEN', 'Invalid request origin.', 403)
  }

  const auth = await resolveAuthFromRequest(request, env)
  if (!auth.ok) {
    return errorResponse(auth.code, auth.message, auth.status)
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

  const result = await sendAuditEmail(env, {
    module: validated.data.module,
    eventType: validated.data.eventType,
    subjectContext: validated.data.subjectContext,
    actorEmail: auth.actorEmail,
    employeeEmail: validated.data.employeeEmail,
    extraRecipients: validated.data.extraRecipients,
    payload: validated.data.payload,
    accessToken: auth.accessToken,
  })

  return jsonNoStore(
    {
      id: result.id,
      delivery_status: result.deliveryStatus,
      retry_count: result.retryCount,
    },
    200,
  )
}
