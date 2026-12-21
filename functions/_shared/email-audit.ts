export const AUDIT_MODULES = [
  'AUTH',
  'ATTENDANCE',
  'LEAVE',
  'PROJECTS',
  'TASKS',
  'CRM',
  'TIME_LOGS',
  'FINANCE',
  'SYSTEM_AUDIT',
] as const

export type AuditModule = (typeof AUDIT_MODULES)[number]

export type EmailDirection = 'outbound' | 'inbound' | 'system'
export type EmailDeliveryStatus = 'queued' | 'sent' | 'failed' | 'bounced' | 'skipped'

export const COMPANY_AUDIT_EMAIL = 'synovictechnologies@gmail.com'
export const DEFAULT_EMAIL_FROM = 'audit@synnoviq.com'
export const MAX_EMAIL_RETRIES = 3

export interface EmailAuditEnv {
  SUPABASE_URL?: string
  SUPABASE_ANON_KEY?: string
  DIRECTOR_EMAIL?: string
  RESEND_API_KEY?: string
  EMAIL_FROM?: string
}

export interface SendEmailAuditInput {
  module: AuditModule
  eventType: string
  subjectContext: string
  direction?: EmailDirection
  actorEmail?: string | null
  employeeEmail?: string | null
  extraRecipients?: readonly (string | null | undefined)[]
  payload?: Record<string, unknown>
  html?: string
  text?: string
  accessToken?: string | null
  now?: Date
}

export interface EmailAuditRecordResult {
  id: string | null
  subject: string
  recipients: string[]
  deliveryStatus: EmailDeliveryStatus
  providerMsgId: string | null
  retryCount: number
  lastError: string | null
  createdAtIst: string
}

/**
 * Formats a Date as an Asia/Kolkata (IST) timestamp string: YYYY-MM-DD HH:mm:ss IST.
 */
export function formatIstTimestamp(date: Date = new Date()): string {
  const formatted = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
  return `${formatted} IST`
}

/**
 * Formats an ISO-like Asia/Kolkata timestamp for DB created_at_ist.
 */
export function formatIstDbTimestamp(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * Enforces standardized subject:
 * [SYNNOVIQ-RECORD] [${module}] [${eventType}] [${istTimestamp}] ${subjectContext}
 */
export function formatAuditEmailSubject(params: {
  module: AuditModule
  eventType: string
  subjectContext: string
  now?: Date
}): string {
  const istTimestamp = formatIstTimestamp(params.now)
  const cleanEvent = params.eventType.trim().toUpperCase().replace(/\s+/g, '_')
  const cleanContext = params.subjectContext.trim()
  return `[SYNNOVIQ-RECORD] [${params.module}] [${cleanEvent}] [${istTimestamp}] ${cleanContext}`
}

/**
 * Builds deduplicated recipient list always including DIRECTOR_EMAIL (from env)
 * and synovictechnologies@gmail.com, plus optional employeeEmail and extraRecipients.
 */
export function buildAuditRecipients(params: {
  directorEmail?: string | null
  employeeEmail?: string | null
  extraRecipients?: readonly (string | null | undefined)[]
}): string[] {
  const candidates = [
    params.directorEmail,
    COMPANY_AUDIT_EMAIL,
    params.employeeEmail,
    ...(params.extraRecipients ?? []),
  ]
  const seen = new Set<string>()
  const result: string[] = []

  for (const raw of candidates) {
    if (typeof raw !== 'string') continue
    const normalized = raw.trim().toLowerCase()
    if (!normalized || !normalized.includes('@')) continue
    if (seen.has(normalized)) continue
    seen.add(normalized)
    result.push(normalized)
  }

  return result
}

async function sendViaResendWithRetries(params: {
  apiKey: string
  from: string
  to: string[]
  subject: string
  html: string
  text: string
  fetchFn: typeof fetch
  maxRetries?: number
}): Promise<{
  deliveryStatus: 'sent' | 'failed'
  providerMsgId: string | null
  retryCount: number
  lastError: string | null
}> {
  const maxRetries = params.maxRetries ?? MAX_EMAIL_RETRIES
  let retryCount = 0
  let lastError: string | null = null

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await params.fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: params.from,
          to: params.to,
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      })

      if (response.ok) {
        const body = (await response.json().catch(() => ({}))) as { id?: string }
        return {
          deliveryStatus: 'sent',
          providerMsgId: typeof body.id === 'string' ? body.id : null,
          retryCount,
          lastError: null,
        }
      }

      const errText = await response.text().catch(() => '')
      lastError = `Resend HTTP ${response.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error calling Resend'
    }

    if (attempt < maxRetries) {
      retryCount += 1
    }
  }

  return {
    deliveryStatus: 'failed',
    providerMsgId: null,
    retryCount,
    lastError,
  }
}

export async function recordAndSendAuditEmail(
  env: EmailAuditEnv,
  input: SendEmailAuditInput,
  fetchFn: typeof fetch = fetch,
): Promise<EmailAuditRecordResult> {
  const now = input.now ?? new Date()
  const subject = formatAuditEmailSubject({
    module: input.module,
    eventType: input.eventType,
    subjectContext: input.subjectContext,
    now,
  })
  const recipients = buildAuditRecipients({
    directorEmail: env.DIRECTOR_EMAIL,
    employeeEmail: input.employeeEmail,
    extraRecipients: input.extraRecipients,
  })
  const createdAtIst = formatIstDbTimestamp(now)
  const payloadJson = input.payload ?? {}
  const textBody =
    input.text ??
    `${subject}\nActor: ${input.actorEmail ?? 'system'}\nPayload: ${JSON.stringify(payloadJson, null, 2)}`
  const htmlBody =
    input.html ??
    `<p><strong>${subject}</strong></p><p>Actor: ${input.actorEmail ?? 'system'}</p><pre>${JSON.stringify(payloadJson, null, 2)}</pre>`

  let deliveryStatus: EmailDeliveryStatus = 'skipped'
  let providerMsgId: string | null = null
  let retryCount = 0
  let lastError: string | null = null

  if (env.RESEND_API_KEY && env.RESEND_API_KEY.trim()) {
    const sendResult = await sendViaResendWithRetries({
      apiKey: env.RESEND_API_KEY.trim(),
      from: env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM,
      to: recipients,
      subject,
      html: htmlBody,
      text: textBody,
      fetchFn,
    })
    deliveryStatus = sendResult.deliveryStatus
    providerMsgId = sendResult.providerMsgId
    retryCount = sendResult.retryCount
    lastError = sendResult.lastError
  }

  let auditLogId: string | null = null
  if (env.SUPABASE_URL && env.SUPABASE_ANON_KEY && input.accessToken) {
    const dbRes = await fetchFn(`${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/email_audit_logs`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${input.accessToken}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        direction: input.direction ?? 'outbound',
        module: input.module,
        event_type: input.eventType.trim().toUpperCase(),
        actor_email: input.actorEmail ?? null,
        recipients,
        subject,
        payload_json: payloadJson,
        provider_msg_id: providerMsgId,
        delivery_status: deliveryStatus,
        retry_count: retryCount,
        last_error: lastError,
        created_at_ist: createdAtIst,
      }),
    }).catch(() => null)

    if (dbRes?.ok) {
      const inserted = (await dbRes.json().catch(() => [])) as Array<{ id?: string }>
      auditLogId = typeof inserted[0]?.id === 'string' ? inserted[0].id : null
    }
  }

  return {
    id: auditLogId,
    subject,
    recipients,
    deliveryStatus,
    providerMsgId,
    retryCount,
    lastError,
    createdAtIst,
  }
}

export const sendAuditEmail = recordAndSendAuditEmail
