export const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000

const SESSION_STARTED_AT_KEY = 'cms_ems_session_started_at'

export function recordSessionStart(now: number = Date.now()): number {
  const expiresAt = now + EIGHT_HOURS_MS
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.setItem(SESSION_STARTED_AT_KEY, String(now))
  }
  return expiresAt
}

export function getSessionExpiresAt(now: number = Date.now()): number | null {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return now + EIGHT_HOURS_MS
  }
  const raw = window.sessionStorage.getItem(SESSION_STARTED_AT_KEY)
  if (!raw) {
    return null
  }
  const startedAt = Number(raw)
  if (!Number.isFinite(startedAt)) {
    return null
  }
  return startedAt + EIGHT_HOURS_MS
}

export function isSessionExpired(expiresAt: number | null, now: number = Date.now()): boolean {
  if (expiresAt === null) {
    return true
  }
  return now >= expiresAt
}

export function clearSessionStart(): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(SESSION_STARTED_AT_KEY)
  }
}
