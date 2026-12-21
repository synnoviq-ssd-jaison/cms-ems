import { sendAuditEmail, type AuditModule, type EmailAuditEnv } from './email-audit'

export interface DelayScannerEnv extends EmailAuditEnv {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  SUPABASE_SERVICE_ROLE_KEY: string
}

export interface IstDateTimeParts {
  dateStr: string
  timeHHMM: string
  weekday: number // 0 = Sunday .. 6 = Saturday
}

export interface DelayScannerSummary {
  skipped: boolean
  reason?: string
  istDate: string
  istTime: string
  alertsCreated: number
  dedupedCount: number
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

export function getIstDateTimeParts(now: Date = new Date()): IstDateTimeParts {
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)

  const timeHHMM = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now)

  const weekdayShort = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(now)

  return {
    dateStr,
    timeHHMM,
    weekday: WEEKDAY_MAP[weekdayShort] ?? 1,
  }
}

export function isSundayIst(now: Date = new Date()): boolean {
  return getIstDateTimeParts(now).weekday === 0
}

export function buildDelayAlertDedupeKey(
  entityType: string,
  entityId: string,
  eventType: string,
  istDateStr: string,
): string {
  return `delay:${istDateStr}:${entityType}:${entityId}:${eventType}`
}

async function serviceGet<T>(
  env: DelayScannerEnv,
  path: string,
  fetchFn: typeof fetch,
): Promise<T[]> {
  const res = await fetchFn(`${env.SUPABASE_URL.replace(/\/+$/, '')}${path}`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  })
  if (!res.ok) return []
  return (await res.json().catch(() => [])) as T[]
}

async function serviceInsertNotification(
  env: DelayScannerEnv,
  payload: {
    recipientId: string
    module: string
    eventType: string
    title: string
    body: string
    link: string
    dedupeKey: string
  },
  fetchFn: typeof fetch,
): Promise<void> {
  await fetchFn(`${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/notifications`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      recipient_id: payload.recipientId,
      module: payload.module,
      event_type: payload.eventType,
      title: payload.title,
      body: payload.body,
      link: payload.link,
      metadata: { dedupe_key: payload.dedupeKey },
    }),
  }).catch(() => undefined)
}

export async function runDelayScanner(
  env: DelayScannerEnv,
  options?: { now?: Date; fetchFn?: typeof fetch },
): Promise<DelayScannerSummary> {
  const now = options?.now ?? new Date()
  const fetchFn = options?.fetchFn ?? fetch
  const ist = getIstDateTimeParts(now)

  if (ist.weekday === 0) {
    return {
      skipped: true,
      reason: 'sunday_weekly_off',
      istDate: ist.dateStr,
      istTime: ist.timeHHMM,
      alertsCreated: 0,
      dedupedCount: 0,
    }
  }

  const existingLogs = await serviceGet<{ payload_json?: { dedupe_key?: string } }>(
    env,
    `/rest/v1/email_audit_logs?select=payload_json&created_at_ist=gte.${encodeURIComponent(`${ist.dateStr} 00:00:00`)}`,
    fetchFn,
  )
  const seenKeys = new Set<string>()
  for (const log of existingLogs) {
    if (typeof log.payload_json?.dedupe_key === 'string') {
      seenKeys.add(log.payload_json.dedupe_key)
    }
  }

  let alertsCreated = 0
  let dedupedCount = 0

  const dispatchAlert = async (params: {
    dedupeKey: string
    recipientId: string
    employeeEmail?: string | null
    module: AuditModule
    eventType: string
    subjectContext: string
    title: string
    body: string
    link: string
    payload: Record<string, unknown>
  }) => {
    if (seenKeys.has(params.dedupeKey)) {
      dedupedCount += 1
      return
    }
    seenKeys.add(params.dedupeKey)
    alertsCreated += 1

    await serviceInsertNotification(
      env,
      {
        recipientId: params.recipientId,
        module: params.module,
        eventType: params.eventType,
        title: params.title,
        body: params.body,
        link: params.link,
        dedupeKey: params.dedupeKey,
      },
      fetchFn,
    )

    await sendAuditEmail(
      {
        ...env,
        SUPABASE_ANON_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
      },
      {
        module: params.module,
        eventType: params.eventType,
        subjectContext: params.subjectContext,
        direction: 'system',
        actorEmail: 'system-cron@synnoviq.com',
        employeeEmail: params.employeeEmail,
        payload: { ...params.payload, dedupe_key: params.dedupeKey },
        accessToken: env.SUPABASE_SERVICE_ROLE_KEY,
        now,
      },
      fetchFn,
    )
  }

  const users = await serviceGet<{
    id: string
    email: string
    full_name: string
    is_active: boolean
    gender_category: string | null
  }>(env, '/rest/v1/users?select=id,email,full_name,is_active,gender_category&is_active=eq.true', fetchFn)
  const usersById = new Map(users.map((u) => [u.id, u]))

  const sessions = await serviceGet<{
    id: string
    user_id: string
    current_state: string
    check_in_at: string | null
  }>(
    env,
    `/rest/v1/attendance_sessions?select=id,user_id,current_state,check_in_at&work_date=eq.${encodeURIComponent(ist.dateStr)}`,
    fetchFn,
  )
  const sessionUserIds = new Set(sessions.map((s) => s.user_id))

  // Check A: Missed 09:30 AM logins
  if (ist.timeHHMM > '09:30') {
    const approvedLeaves = await serviceGet<{ user_id: string }>(
      env,
      `/rest/v1/leaves?select=user_id&status=eq.approved&deleted_at=is.null&start_date=lte.${encodeURIComponent(ist.dateStr)}&end_date=gte.${encodeURIComponent(ist.dateStr)}`,
      fetchFn,
    )
    const onLeaveIds = new Set(approvedLeaves.map((l) => l.user_id))

    for (const user of users) {
      if (!sessionUserIds.has(user.id) && !onLeaveIds.has(user.id)) {
        await dispatchAlert({
          dedupeKey: buildDelayAlertDedupeKey('user', user.id, 'MISSED_LOGIN', ist.dateStr),
          recipientId: user.id,
          employeeEmail: user.email,
          module: 'ATTENDANCE',
          eventType: 'MISSED_LOGIN',
          subjectContext: `${user.full_name} (${ist.dateStr})`,
          title: 'Missed 09:30 AM Login',
          body: `${user.full_name} has not checked in for ${ist.dateStr}.`,
          link: '/attendance',
          payload: { user_id: user.id, work_date: ist.dateStr, ist_time: ist.timeHHMM },
        })
      }
    }
  }

  // Check B: Unreturned / over-breaks
  const openBreaks = await serviceGet<{
    id: string
    user_id: string
    break_type: string
    started_at: string
  }>(env, '/rest/v1/attendance_breaks?select=id,user_id,break_type,started_at&ended_at=is.null', fetchFn)

  for (const brk of openBreaks) {
    const user = usersById.get(brk.user_id)
    if (!user) continue
    const elapsedMins = Math.floor((now.getTime() - Date.parse(brk.started_at)) / 60_000)
    const pastWindow =
      (brk.break_type === 'morning' && (elapsedMins > 10 || ist.timeHHMM > '11:30')) ||
      (brk.break_type === 'lunch' &&
        (elapsedMins > 30 ||
          ist.timeHHMM > (user.gender_category === 'female' ? '13:30' : '13:00'))) ||
      (brk.break_type === 'evening' && (elapsedMins > 10 || ist.timeHHMM > '16:30'))

    if (pastWindow) {
      await dispatchAlert({
        dedupeKey: buildDelayAlertDedupeKey('break', brk.id, 'OVER_BREAK', ist.dateStr),
        recipientId: user.id,
        employeeEmail: user.email,
        module: 'ATTENDANCE',
        eventType: 'OVER_BREAK',
        subjectContext: `${user.full_name} - ${brk.break_type}`,
        title: 'Break Overrun Alert',
        body: `${user.full_name} exceeded the ${brk.break_type} break window.`,
        link: '/attendance',
        payload: { break_id: brk.id, break_type: brk.break_type, elapsed_mins: elapsedMins },
      })
    }
  }

  // Check C: Missed 18:30 PM logouts
  if (ist.timeHHMM > '18:30') {
    for (const session of sessions) {
      if (['active', 'working', 'on_break', 'paused'].includes(session.current_state)) {
        const user = usersById.get(session.user_id)
        await dispatchAlert({
          dedupeKey: buildDelayAlertDedupeKey('session', session.id, 'MISSED_LOGOUT', ist.dateStr),
          recipientId: session.user_id,
          employeeEmail: user?.email,
          module: 'ATTENDANCE',
          eventType: 'MISSED_LOGOUT',
          subjectContext: `${user?.full_name ?? session.user_id} (${ist.dateStr})`,
          title: 'Missed 18:30 PM Logout',
          body: `Attendance session for ${ist.dateStr} is still ${session.current_state}.`,
          link: '/attendance',
          payload: { session_id: session.id, work_date: ist.dateStr },
        })
      }
    }
  }

  // Check D: Overdue tasks & missed client follow-ups
  const overdueTasks = await serviceGet<{
    id: string
    title: string
    assignee_id: string
    due_date: string
  }>(
    env,
    `/rest/v1/tasks?select=id,title,assignee_id,due_date&deleted_at=is.null&due_date=lt.${encodeURIComponent(ist.dateStr)}&status=not.in.(done,completed)`,
    fetchFn,
  )

  for (const task of overdueTasks) {
    const assignee = usersById.get(task.assignee_id)
    await dispatchAlert({
      dedupeKey: buildDelayAlertDedupeKey('task', task.id, 'TASK_OVERDUE', ist.dateStr),
      recipientId: task.assignee_id,
      employeeEmail: assignee?.email,
      module: 'TASKS',
      eventType: 'TASK_OVERDUE',
      subjectContext: task.title,
      title: 'Overdue Task Alert',
      body: `Task "${task.title}" was due on ${task.due_date}.`,
      link: `/tasks/${task.id}`,
      payload: { task_id: task.id, due_date: task.due_date },
    })
  }

  const missedLeads = await serviceGet<{
    id: string
    title: string
    owner_id: string
    next_followup_at: string
  }>(
    env,
    `/rest/v1/leads?select=id,title,owner_id,next_followup_at&deleted_at=is.null&stage=not.in.(won,lost)&next_followup_at=lte.${encodeURIComponent(`${ist.dateStr}T23:59:59+05:30`)}`,
    fetchFn,
  )

  for (const lead of missedLeads) {
    const owner = usersById.get(lead.owner_id)
    await dispatchAlert({
      dedupeKey: buildDelayAlertDedupeKey('lead', lead.id, 'FOLLOWUP_DUE', ist.dateStr),
      recipientId: lead.owner_id,
      employeeEmail: owner?.email,
      module: 'CRM',
      eventType: 'FOLLOWUP_DUE',
      subjectContext: lead.title,
      title: 'Client Follow-up Due',
      body: `Follow-up for lead "${lead.title}" is due/overdue.`,
      link: '/leads',
      payload: { lead_id: lead.id, next_followup_at: lead.next_followup_at },
    })
  }

  return {
    skipped: false,
    istDate: ist.dateStr,
    istTime: ist.timeHHMM,
    alertsCreated,
    dedupedCount,
  }
}
