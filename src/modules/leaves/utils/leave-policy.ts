export const MONTHLY_PAID_LEAVE_LIMIT = 2

export type LeavePaymentClassification = 'paid' | 'unpaid' | 'partially_paid'

export interface LeaveBalanceAllocation {
  requestedDays: number
  paidDays: number
  unpaidDays: number
  classification: LeavePaymentClassification
}

/**
 * Counts inclusive calendar days between YYYY-MM-DD start and end dates.
 */
export function countLeaveDaysInclusive(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0
  }
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1
}

/**
 * Rule 1: Non-sick leave requests require at least 24 hours advance notice
 * relative to Asia/Kolkata time.
 */
export function meetsAdvanceNoticePolicy(
  startDate: string,
  leaveType: string,
  now: Date = new Date(),
): boolean {
  if (leaveType.trim().toLowerCase() === 'sick') {
    return true
  }

  const kolkataNowStr = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(now)
    .replace(' ', 'T')

  const nowMs = Date.parse(`${kolkataNowStr}+05:30`)
  const startMs = Date.parse(`${startDate}T00:00:00+05:30`)
  if (Number.isNaN(nowMs) || Number.isNaN(startMs)) {
    return false
  }

  return startMs - nowMs >= 24 * 60 * 60 * 1000
}

export function validateLeaveSubmission(input: {
  leaveType: string
  startDate: string
  endDate: string
  reason: string
  hasDocument: boolean
  now?: Date
}): { ok: true } | { ok: false; message: string } {
  const days = countLeaveDaysInclusive(input.startDate, input.endDate)
  if (days <= 0) {
    return { ok: false, message: 'End date must be on or after start date.' }
  }
  const trimmedReason = input.reason.trim()
  if (trimmedReason.length < 3) {
    return { ok: false, message: 'A meaningful leave reason is required.' }
  }
  if (!meetsAdvanceNoticePolicy(input.startDate, input.leaveType, input.now)) {
    return {
      ok: false,
      message: 'Non-sick leave requests must be submitted at least 24 hours in advance (IST).',
    }
  }
  if (days > 2) {
    if (trimmedReason.length < 10) {
      return {
        ok: false,
        message: 'Leave exceeding 2 consecutive days requires a detailed reason (at least 10 characters).',
      }
    }
    if (!input.hasDocument) {
      return {
        ok: false,
        message: 'Supporting document is required for continuous leave exceeding 2 days.',
      }
    }
  }
  return { ok: true }
}

/**
 * Rule 3: Calculates paid vs unpaid days against the 2 paid days/month limit,
 * including requests spanning multiple calendar months.
 */
export function calculateMonthlyPaidUnpaidAllocation(
  startDate: string,
  endDate: string,
  approvedDaysByMonth: Record<string, number>,
): LeaveBalanceAllocation {
  const totalDays = countLeaveDaysInclusive(startDate, endDate)
  if (totalDays === 0) {
    return {
      requestedDays: 0,
      paidDays: 0,
      unpaidDays: 0,
      classification: 'unpaid',
    }
  }

  const runningUsed: Record<string, number> = { ...approvedDaysByMonth }
  let paidDays = 0
  let unpaidDays = 0

  const cursor = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)

  while (cursor <= end) {
    const monthKey = cursor.toISOString().slice(0, 7)
    const used = runningUsed[monthKey] ?? 0
    if (used < MONTHLY_PAID_LEAVE_LIMIT) {
      paidDays += 1
      runningUsed[monthKey] = used + 1
    } else {
      unpaidDays += 1
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  const classification: LeavePaymentClassification =
    paidDays > 0 && unpaidDays > 0
      ? 'partially_paid'
      : paidDays > 0
        ? 'paid'
        : 'unpaid'

  return {
    requestedDays: totalDays,
    paidDays,
    unpaidDays,
    classification,
  }
}
