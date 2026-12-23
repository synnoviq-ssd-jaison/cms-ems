export interface StoredSession {
  sessionId: string
  accessToken: string
  refreshToken: string
  userId: string
  email: string
  createdAt: number
  expiresAt: number
}

interface RateLimitState {
  count: number
  windowStart: number
  lockedUntil: number | null
}

export class AuthSessionStore {
  private readonly state: DurableObjectState

  constructor(state: DurableObjectState) {
    this.state = state
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === 'POST' && url.pathname === '/create') {
      const body = (await request.json()) as StoredSession
      await this.state.storage.put('session', body)
      return new Response(JSON.stringify({ ok: true }), { status: 201 })
    }

    if (request.method === 'GET' && url.pathname === '/get') {
      const session = await this.state.storage.get<StoredSession>('session')
      if (!session) {
        return new Response(JSON.stringify({ session: null }), { status: 404 })
      }
      if (Date.now() >= session.expiresAt) {
        await this.state.storage.delete('session')
        return new Response(JSON.stringify({ session: null, expired: true }), { status: 401 })
      }
      return new Response(JSON.stringify({ session }), { status: 200 })
    }

    if (request.method === 'POST' && url.pathname === '/update-tokens') {
      const existing = await this.state.storage.get<StoredSession>('session')
      if (!existing || Date.now() >= existing.expiresAt) {
        await this.state.storage.delete('session')
        return new Response(JSON.stringify({ error: 'Session expired' }), { status: 401 })
      }
      const body = (await request.json()) as { accessToken: string; refreshToken: string }
      const updated: StoredSession = {
        ...existing,
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
      }
      await this.state.storage.put('session', updated)
      return new Response(JSON.stringify({ session: updated }), { status: 200 })
    }

    if (request.method === 'DELETE' && url.pathname === '/revoke') {
      await this.state.storage.delete('session')
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }

    return new Response('Not Found', { status: 404 })
  }
}

export class AuthRateLimiter {
  private readonly state: DurableObjectState

  constructor(state: DurableObjectState) {
    this.state = state
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const now = Date.now()

    if (request.method === 'POST' && url.pathname === '/check') {
      const record = await this.state.storage.get<RateLimitState>('attempts')
      if (!record) {
        return new Response(JSON.stringify({ allowed: true, retryAfterMs: 0 }), { status: 200 })
      }
      if (record.lockedUntil !== null) {
        if (now < record.lockedUntil) {
          return new Response(
            JSON.stringify({ allowed: false, retryAfterMs: record.lockedUntil - now }),
            { status: 429 },
          )
        }
        await this.state.storage.delete('attempts')
      }
      return new Response(JSON.stringify({ allowed: true, retryAfterMs: 0 }), { status: 200 })
    }

    if (request.method === 'POST' && url.pathname === '/fail') {
      const body = (await request.json()) as { lockoutMs?: number }
      const lockoutMs = body.lockoutMs ?? 15 * 60 * 1000
      const existing = await this.state.storage.get<RateLimitState>('attempts')

      if (!existing || now - existing.windowStart >= lockoutMs) {
        await this.state.storage.put('attempts', {
          count: 1,
          windowStart: now,
          lockedUntil: null,
        })
        return new Response(JSON.stringify({ locked: false, retryAfterMs: 0 }), { status: 200 })
      }

      const nextCount = existing.count + 1
      if (nextCount >= 5) {
        const lockedUntil = now + lockoutMs
        await this.state.storage.put('attempts', {
          count: nextCount,
          windowStart: existing.windowStart,
          lockedUntil,
        })
        return new Response(JSON.stringify({ locked: true, retryAfterMs: lockoutMs }), {
          status: 429,
        })
      }

      await this.state.storage.put('attempts', {
        count: nextCount,
        windowStart: existing.windowStart,
        lockedUntil: null,
      })
      return new Response(JSON.stringify({ locked: false, retryAfterMs: 0 }), { status: 200 })
    }

    if (request.method === 'POST' && url.pathname === '/reset') {
      await this.state.storage.delete('attempts')
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }

    return new Response('Not Found', { status: 404 })
  }
}

export default {
  fetch() {
    return new Response('CMS-EMS Auth Durable Object Worker', { status: 200 })
  },
}
