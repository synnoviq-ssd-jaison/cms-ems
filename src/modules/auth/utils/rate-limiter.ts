interface AttemptRecord {
  count: number
  windowStart: number
  lockedUntil: number | null
}

const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000
const LOCKOUT_MS = 15 * 60 * 1000

export class LoginRateLimiter {
  private readonly attempts = new Map<string, AttemptRecord>()

  private normalizeKey(email: string): string {
    return email.trim().toLowerCase()
  }

  check(email: string, now: number = Date.now()): { allowed: boolean; retryAfterMs: number } {
    const key = this.normalizeKey(email)
    const record = this.attempts.get(key)
    if (!record) {
      return { allowed: true, retryAfterMs: 0 }
    }

    if (record.lockedUntil !== null) {
      if (now < record.lockedUntil) {
        return { allowed: false, retryAfterMs: record.lockedUntil - now }
      }
      this.attempts.delete(key)
      return { allowed: true, retryAfterMs: 0 }
    }

    if (now - record.windowStart >= WINDOW_MS) {
      this.attempts.delete(key)
      return { allowed: true, retryAfterMs: 0 }
    }

    return { allowed: true, retryAfterMs: 0 }
  }

  recordFailure(email: string, now: number = Date.now()): { locked: boolean; retryAfterMs: number } {
    const key = this.normalizeKey(email)
    const existing = this.attempts.get(key)

    if (!existing || now - existing.windowStart >= WINDOW_MS) {
      this.attempts.set(key, {
        count: 1,
        windowStart: now,
        lockedUntil: null,
      })
      return { locked: false, retryAfterMs: 0 }
    }

    const nextCount = existing.count + 1
    if (nextCount >= MAX_ATTEMPTS) {
      const lockedUntil = now + LOCKOUT_MS
      this.attempts.set(key, {
        count: nextCount,
        windowStart: existing.windowStart,
        lockedUntil,
      })
      return { locked: true, retryAfterMs: LOCKOUT_MS }
    }

    this.attempts.set(key, {
      count: nextCount,
      windowStart: existing.windowStart,
      lockedUntil: null,
    })
    return { locked: false, retryAfterMs: 0 }
  }

  reset(email: string): void {
    this.attempts.delete(this.normalizeKey(email))
  }
}

export const loginRateLimiter = new LoginRateLimiter()
