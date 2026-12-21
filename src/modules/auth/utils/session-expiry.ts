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

const EMAIL_FAILURE_BANNER_DISMISS_PREFIX =
  'cms_ems_email_failure_banner_dismissed:'

export function clearSessionStart(): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(SESSION_STARTED_AT_KEY)
  }
}

/**
 * Removes only the namespaced email-failure banner dismissal keys from
 * `sessionStorage` without clearing unrelated keys.
 */
export function clearEmailFailureBannerDismissals(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return
  }
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i)
      if (key && key.startsWith(EMAIL_FAILURE_BANNER_DISMISS_PREFIX)) {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) {
      window.sessionStorage.removeItem(key)
    }
  } catch {
    // Ignore restricted/unavailable sessionStorage.
  }
}
