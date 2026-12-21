export type AuditModule =
  | 'AUTH'
  | 'ATTENDANCE'
  | 'LEAVE'
  | 'PROJECTS'
  | 'TASKS'
  | 'CRM'
  | 'TIME_LOGS'
  | 'FINANCE'
  | 'SYSTEM_AUDIT'

export interface EmitAuditEventInput {
  module: AuditModule
  eventType: string
  subjectContext: string
  payload?: Record<string, unknown>
  employeeEmail?: string | null
  extraRecipients?: string[]
}

export interface EmitAuditEventResult {
  ok: boolean
  status?: number
}

/**
 * Non-blocking client helper that dispatches a server-side audit email
 * via POST /api/audit/send. Never throws so primary UI actions cannot fail
 * when email delivery is skipped or unavailable.
 */
export async function emitAuditEvent(
  input: EmitAuditEventInput,
): Promise<EmitAuditEventResult> {
  try {
    if (typeof fetch !== 'function') {
      return { ok: false }
    }

    const res = await fetch('/api/audit/send', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        module: input.module,
        eventType: input.eventType,
        subjectContext: input.subjectContext,
        payload: input.payload ?? {},
        employeeEmail: input.employeeEmail ?? null,
        extraRecipients: input.extraRecipients,
      }),
    })

    return { ok: res.ok, status: res.status }
  } catch {
    return { ok: false }
  }
}
