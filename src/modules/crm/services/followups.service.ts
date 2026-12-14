import type { LeadRecord } from '@/modules/crm/services/leads.service'

export type FollowUpBucket = 'today' | 'upcoming' | 'overdue' | 'none'

export interface FollowUpSummary {
  today: LeadRecord[]
  upcoming: LeadRecord[]
  overdue: LeadRecord[]
  stalled: LeadRecord[]
  counts: {
    today: number
    upcoming: number
    overdue: number
    pendingTotal: number
    stalled: number
  }
}

const KOLKATA_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const CLOSED_STAGES = new Set(['won', 'lost'])
const DEFAULT_STALE_DAYS = 7

export function getKolkataDateString(date: Date | string): string {
  const parsed = typeof date === 'string' ? new Date(date) : date
  return KOLKATA_FORMATTER.format(parsed)
}

export function categorizeFollowUp(
  nextFollowupAt: string | null,
  now: Date = new Date(),
): FollowUpBucket {
  if (!nextFollowupAt) {
    return 'none'
  }
  const targetDay = getKolkataDateString(nextFollowupAt)
  const todayDay = getKolkataDateString(now)

  if (targetDay < todayDay) {
    return 'overdue'
  }
  if (targetDay === todayDay) {
    return 'today'
  }
  return 'upcoming'
}

export function isLeadStalled(
  lead: LeadRecord,
  staleDays: number = DEFAULT_STALE_DAYS,
  now: Date = new Date(),
): boolean {
  if (CLOSED_STAGES.has(lead.stage) || lead.deleted_at !== null) {
    return false
  }
  if (lead.next_followup_at) {
    return false
  }
  const updatedMs = new Date(lead.updated_at).getTime()
  const thresholdMs = now.getTime() - staleDays * 24 * 60 * 60 * 1000
  return updatedMs < thresholdMs
}

export function getFollowUpBuckets(
  leads: LeadRecord[],
  now: Date = new Date(),
): FollowUpSummary {
  const today: LeadRecord[] = []
  const upcoming: LeadRecord[] = []
  const overdue: LeadRecord[] = []
  const stalled: LeadRecord[] = []

  for (const lead of leads) {
    if (CLOSED_STAGES.has(lead.stage) || lead.deleted_at !== null) {
      continue
    }

    const bucket = categorizeFollowUp(lead.next_followup_at, now)
    if (bucket === 'today') {
      today.push(lead)
    } else if (bucket === 'upcoming') {
      upcoming.push(lead)
    } else if (bucket === 'overdue') {
      overdue.push(lead)
    }

    if (isLeadStalled(lead, DEFAULT_STALE_DAYS, now)) {
      stalled.push(lead)
    }
  }

  return {
    today,
    upcoming,
    overdue,
    stalled,
    counts: {
      today: today.length,
      upcoming: upcoming.length,
      overdue: overdue.length,
      pendingTotal: today.length + upcoming.length + overdue.length,
      stalled: stalled.length,
    },
  }
}
