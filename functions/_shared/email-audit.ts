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
export type AuditEmailPolicy = 'critical_full' | 'critical_alert' | 'in_app_only'

export const DEFAULT_EMAIL_FROM = 'noreply@synnoviq.com'
export const DEFAULT_AUDIT_EMAILS = [
  'director@synnoviq.com',
  'synnoviqtechnologies@gmail.com',
] as const
export const MAX_EMAIL_RETRIES = 3

const CRITICAL_ATTENDANCE_EVENTS = new Set([
  'MISSED_LOGIN',
  'OVER_BREAK',
  'MISSED_LOGOUT',
  'UNSCHEDULED_PAUSE',
  'AUTHORIZED_PAUSE_DELAY',
])

const CRITICAL_DELAY_EVENTS = new Set([
  'OVERDUE_TASK',
  'MISSED_CLIENT_FOLLOWUP',
  'PROJECT_DELAY',
  'MILESTONE_DELAY',
  'SUBMISSION_DELAY',
])

const CRITICAL_LEAVE_EVENTS = new Set([
  'LEAVE_APPLIED',
  'LEAVE_APPROVED',
  'LEAVE_REJECTED',
])

/**
 * Free-Tier Email Routing Policy (<= 100 emails/day for 10 employees):
 * - critical_full: Auth/Security, Finance approvals/rejections, and Daily EOD Digest
 *   -> Resend ON, routed to DIRECTOR_EMAIL + COMPANY_EMAIL (+ employee if provided).
 * - critical_alert: Delay/Exception alerts and Leave decisions
 *   -> Resend ON, routed to DIRECTOR_EMAIL + concerned employee ONLY (no COMPANY_EMAIL fan-out).
 * - in_app_only: Routine Check-In/Out, Break Start/Resume, minor task/time-log updates
 *   -> Resend SKIPPED, logged to email_audit_logs with delivery_status='skipped'.
 */
export function classifyAuditEmailPolicy(
  module: AuditModule,
  eventType: string,
): AuditEmailPolicy {
  const normalizedEvent = eventType.trim().toUpperCase().replace(/\s+/g, '_')

  if (module === 'AUTH' || module === 'FINANCE') {
    return 'critical_full'
  }

  if (module === 'ATTENDANCE' && normalizedEvent === 'DAILY_EOD_DIGEST') {
    return 'critical_full'
  }

  if (module === 'ATTENDANCE' && CRITICAL_ATTENDANCE_EVENTS.has(normalizedEvent)) {
    return 'critical_alert'
  }

  if (module === 'LEAVE' && CRITICAL_LEAVE_EVENTS.has(normalizedEvent)) {
    return 'critical_alert'
  }

  if (CRITICAL_DELAY_EVENTS.has(normalizedEvent)) {
    return 'critical_alert'
  }

  return 'in_app_only'
}

const EMAIL_ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmailAddress(value: string): boolean {
  return EMAIL_ADDRESS_PATTERN.test(value)
}

/**
 * Ensures fetch is always called with globalThis as receiver so Cloudflare Workers
 * never throw `TypeError: Illegal invocation` when passed through options/params objects.
 */
export function bindFetch(fetchFn?: typeof fetch): typeof fetch {
  const target = fetchFn ?? globalThis.fetch
  return (input, init) => target.call(globalThis, input, init)
}

export interface EmailAuditEnv {
  SUPABASE_URL?: string
  SUPABASE_ANON_KEY?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  DIRECTOR_EMAIL?: string
  COMPANY_EMAIL?: string
  AUDIT_EMAILS?: string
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
  auditLogged: boolean
  auditLogError: string | null
  providerMsgId: string | null
  retryCount: number
  lastError: string | null
  createdAtIst: string
}

export interface PersistAuditLogResult {
  id: string | null
  auditLogged: boolean
  auditLogError: string | null
}

/**
 * Persists a row to public.email_audit_logs strictly via server-side service_role.
 * Never falls back to anon or authenticated user tokens and never exposes credentials
 * or sensitive response bodies in returned diagnostics.
 */
export async function persistAuditLogRow(params: {
  env: EmailAuditEnv
  row: {
    direction: EmailDirection
    module: AuditModule
    event_type: string
    actor_email: string | null
    recipients: string[]
    subject: string
    payload_json: Record<string, unknown>
    provider_msg_id: string | null
    delivery_status: EmailDeliveryStatus
    retry_count: number
    last_error: string | null
    created_at_ist: string
  }
  fetchFn?: typeof fetch
}): Promise<PersistAuditLogResult> {
  const supabaseUrl = params.env.SUPABASE_URL?.trim() ?? ''
  const serviceRoleKey = params.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? ''

  if (!supabaseUrl) {
    return {
      id: null,
      auditLogged: false,
      auditLogError: 'SUPABASE_URL is not configured for audit logging.',
    }
  }

  if (!serviceRoleKey) {
    return {
      id: null,
      auditLogged: false,
      auditLogError: 'SUPABASE_SERVICE_ROLE_KEY is not configured for audit logging.',
    }
  }

  const safeFetch = bindFetch(params.fetchFn)
  let dbRes: Response
  try {
    dbRes = await safeFetch(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1/email_audit_logs`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(params.row),
    })
  } catch {
    return {
      id: null,
      auditLogged: false,
      auditLogError: 'Network error while persisting audit log.',
    }
  }

  if (dbRes.status === 401 || dbRes.status === 403) {
    return {
      id: null,
      auditLogged: false,
      auditLogError: 'Audit log persistence rejected by database authorization.',
    }
  }

  if (!dbRes.ok) {
    return {
      id: null,
      auditLogged: false,
      auditLogError: `Audit log persistence failed with HTTP ${dbRes.status}.`,
    }
  }

  const inserted = (await dbRes.json().catch(() => null)) as Array<{ id?: unknown }> | null
  const confirmedId =
    Array.isArray(inserted) &&
    typeof inserted[0]?.id === 'string' &&
    inserted[0].id.trim().length > 0
      ? inserted[0].id.trim()
      : null

  if (!confirmedId) {
    return {
      id: null,
      auditLogged: false,
      auditLogError: 'Audit log persistence response did not confirm a record id.',
    }
  }

  return {
    id: confirmedId,
    auditLogged: true,
    auditLogError: null,
  }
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

export interface MandatoryRecipientsValidationResult {
  ok: boolean
  recipients: string[]
  errors: string[]
}

/**
 * Normalizes, validates, and deduplicates mandatory audit recipients:
 * DIRECTOR_EMAIL, COMPANY_EMAIL, and concerned employee email (no hardcoded fallbacks).
 * Fails closed with explicit errors if any mandatory recipient is missing or invalid.
 */
export function validateMandatoryAuditRecipients(params: {
  directorEmail?: string | null
  companyEmail?: string | null
  employeeEmail?: string | null
  extraRecipients?: readonly (string | null | undefined)[]
  policy?: AuditEmailPolicy
}): MandatoryRecipientsValidationResult {
  const policy = params.policy ?? 'critical_full'
  const errors: string[] = []
  const mandatorySources: Array<{
    raw: string | null | undefined
    missingMessage: string
    invalidMessage: string
  }> = [
    {
      raw: params.directorEmail,
      missingMessage: 'DIRECTOR_EMAIL is not configured.',
      invalidMessage: 'DIRECTOR_EMAIL is invalid.',
    },
  ]

  if (policy === 'critical_full') {
    mandatorySources.push({
      raw: params.companyEmail,
      missingMessage: 'COMPANY_EMAIL is not configured.',
      invalidMessage: 'COMPANY_EMAIL is invalid.',
    })
  }

  if (policy === 'critical_alert') {
    mandatorySources.push({
      raw: params.employeeEmail,
      missingMessage: 'Concerned employee email is missing.',
      invalidMessage: 'Concerned employee email is invalid.',
    })
  }

  const seen = new Set<string>()
  const recipients: string[] = []

  const pushUnique = (raw: string | null | undefined) => {
    if (typeof raw !== 'string') return
    const normalized = raw.trim().toLowerCase()
    if (!normalized || !isValidEmailAddress(normalized)) return
    if (seen.has(normalized)) return
    seen.add(normalized)
    recipients.push(normalized)
  }

  for (const source of mandatorySources) {
    const trimmed = typeof source.raw === 'string' ? source.raw.trim() : ''
    if (!trimmed) {
      errors.push(source.missingMessage)
      continue
    }
    if (!isValidEmailAddress(trimmed)) {
      errors.push(source.invalidMessage)
      continue
    }
    pushUnique(trimmed)
  }

  if (policy !== 'critical_alert') {
    pushUnique(params.employeeEmail)
  }

  for (const extra of params.extraRecipients ?? []) {
    pushUnique(extra)
  }

  return {
    ok: errors.length === 0,
    recipients,
    errors,
  }
}

/**
 * Merges original event recipients with mandatory audit recipients from env.AUDIT_EMAILS
 * (comma-separated), falling back to ["director@synnoviq.com", "synnoviqtechnologies@gmail.com"].
 * Normalizes (trim + lowercase), validates email format, and removes duplicates.
 */
export function getAuditRecipients(
  originalRecipients:
    | string
    | readonly (string | null | undefined)[]
    | null
    | undefined,
  env?: Pick<EmailAuditEnv, 'AUDIT_EMAILS'>,
): string[] {
  const initialList = Array.isArray(originalRecipients)
    ? originalRecipients
    : typeof originalRecipients === 'string'
      ? [originalRecipients]
      : []

  const envAuditRaw = env?.AUDIT_EMAILS?.trim()
  const mandatoryAuditList = envAuditRaw
    ? envAuditRaw
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
    : [...DEFAULT_AUDIT_EMAILS]

  const merged = new Set<string>()
  for (const raw of [...initialList, ...mandatoryAuditList]) {
    if (typeof raw !== 'string') continue
    const normalized = raw.trim().toLowerCase()
    if (!normalized || !isValidEmailAddress(normalized)) continue
    merged.add(normalized)
  }

  return Array.from(merged)
}

/**
 * Builds deduplicated recipient list from DIRECTOR_EMAIL, COMPANY_EMAIL,
 * employeeEmail, and optional extraRecipients with zero hardcoded fallbacks.
 */
export function buildAuditRecipients(params: {
  directorEmail?: string | null
  companyEmail?: string | null
  employeeEmail?: string | null
  extraRecipients?: readonly (string | null | undefined)[]
}): string[] {
  return validateMandatoryAuditRecipients(params).recipients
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
  const { fetchFn } = params
  const maxRetries = params.maxRetries ?? MAX_EMAIL_RETRIES
  let retryCount = 0
  let lastError: string | null = null

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await fetchFn('https://api.resend.com/emails', {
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
  fetchFn?: typeof fetch,
): Promise<EmailAuditRecordResult> {
  const safeFetch = bindFetch(fetchFn)
  const now = input.now ?? new Date()
  const subject = formatAuditEmailSubject({
    module: input.module,
    eventType: input.eventType,
    subjectContext: input.subjectContext,
    now,
  })
  const policy = classifyAuditEmailPolicy(input.module, input.eventType)
  const recipientCheck = validateMandatoryAuditRecipients({
    directorEmail: env.DIRECTOR_EMAIL,
    companyEmail: env.COMPANY_EMAIL,
    employeeEmail: input.employeeEmail,
    extraRecipients: input.extraRecipients,
    policy,
  })
  const recipients =
    policy === 'in_app_only'
      ? recipientCheck.recipients
      : getAuditRecipients(recipientCheck.recipients, env)
  const createdAtIst = formatIstDbTimestamp(now)
  const payloadJson =
    policy === 'in_app_only'
      ? { ...(input.payload ?? {}), free_tier_policy: 'in_app_only' }
      : (input.payload ?? {})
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

  // Free-tier mode: routine events stay in email_audit_logs + in-app notifications without calling Resend.
  if (policy === 'in_app_only') {
    deliveryStatus = 'skipped'
  } else if (!recipientCheck.ok) {
    deliveryStatus = 'failed'
    lastError = recipientCheck.errors.join(' ')
  } else if (env.RESEND_API_KEY && env.RESEND_API_KEY.trim()) {
    const sendResult = await sendViaResendWithRetries({
      apiKey: env.RESEND_API_KEY.trim(),
      from: env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM,
      to: recipients,
      subject,
      html: htmlBody,
      text: textBody,
      fetchFn: safeFetch,
    })
    deliveryStatus = sendResult.deliveryStatus
    providerMsgId = sendResult.providerMsgId
    retryCount = sendResult.retryCount
    lastError = sendResult.lastError
  }

  const persistence = await persistAuditLogRow({
    env,
    row: {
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
    },
    fetchFn: safeFetch,
  })

  return {
    id: persistence.id,
    subject,
    recipients,
    deliveryStatus,
    auditLogged: persistence.auditLogged,
    auditLogError: persistence.auditLogError,
    providerMsgId,
    retryCount,
    lastError,
    createdAtIst,
  }
}

export const sendAuditEmail = recordAndSendAuditEmail
