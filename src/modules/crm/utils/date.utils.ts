/**
 * Timezone-safe local calendar date utilities for YYYY-MM-DD strings.
 * Avoids `new Date('YYYY-MM-DD')` UTC-midnight shifts across timezones.
 */

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function getLocalTodayIsoDate(reference: Date = new Date()): string {
  const year = reference.getFullYear()
  const month = pad2(reference.getMonth() + 1)
  const day = pad2(reference.getDate())
  return `${year}-${month}-${day}`
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parsed = parseIsoDateParts(isoDate)
  if (!parsed) return isoDate
  const dt = new Date(parsed.year, parsed.month - 1, parsed.day + days)
  return getLocalTodayIsoDate(dt)
}

export function getLocalCurrentDateTimeInput(reference: Date = new Date()): string {
  const datePart = getLocalTodayIsoDate(reference)
  const hours = pad2(reference.getHours())
  const minutes = pad2(reference.getMinutes())
  return `${datePart}T${hours}:${minutes}`
}

export function parseIsoDateParts(
  isoDate: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const check = new Date(year, month - 1, day)
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null
  }
  return { year, month, day }
}

export function isValidIsoDate(isoDate: string): boolean {
  return parseIsoDateParts(isoDate) !== null
}

export function isValidLocalDateTime(value: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})$/.exec(value.trim())
  if (!match) return false
  if (!isValidIsoDate(match[1])) return false
  const hour = Number(match[2])
  const minute = Number(match[3])
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59
}

export function normalizeDateTimeKey(value: string): string {
  return value.trim().replace('T', ' ')
}

export function formatIsoDateDisplay(isoDate: string): string {
  const parts = parseIsoDateParts(isoDate)
  if (!parts) return isoDate
  const localDate = new Date(parts.year, parts.month - 1, parts.day)
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(localDate)
}

export function formatDateTimeDisplay(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})$/.exec(value.trim())
  if (!match) return value
  return `${formatIsoDateDisplay(match[1])} · ${match[2]}`
}

export type FollowUpBucket = 'overdue' | 'today' | 'upcoming'

export function classifyFollowUpDate(
  followUpDate: string,
  todayIso: string = getLocalTodayIsoDate(),
): FollowUpBucket {
  if (followUpDate < todayIso) return 'overdue'
  if (followUpDate === todayIso) return 'today'
  return 'upcoming'
}
