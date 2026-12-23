export interface BffEnv {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  APP_ORIGIN?: string
  AUTH_LOCKOUT_DURATION_MS?: string
  AUTH_SESSION_STORE: DurableObjectNamespace
  AUTH_RATE_LIMIT: DurableObjectNamespace
}

export interface StoredSession {
  sessionId: string
  accessToken: string
  refreshToken: string
  userId: string
  email: string
  createdAt: number
  expiresAt: number
}

export interface ActiveUserProfile {
  id: string
  email: string
  full_name: string
  role: 'director' | 'system_manager' | 'dept_lead' | 'employee'
  is_active: boolean
  department: string
  daily_capacity_hrs: number
}

export async function fetchActiveProfile(
  env: BffEnv,
  userId: string,
  accessToken: string,
): Promise<{ ok: true; profile: ActiveUserProfile } | { ok: false; status: number; code: string; message: string }> {
  const res = await fetch(
    `${env.SUPABASE_URL}/rest/v1/users?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name,role,is_active,department,daily_capacity_hrs`,
    {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )

  if (!res.ok) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: 'Unable to verify user profile.' }
  }

  const rows = (await res.json()) as ActiveUserProfile[]
  const profile = rows[0]
  if (!profile) {
    return { ok: false, status: 403, code: 'PROFILE_NOT_FOUND', message: 'User profile not found.' }
  }

  if (!profile.is_active) {
    return { ok: false, status: 403, code: 'PROFILE_INACTIVE', message: 'User account is inactive.' }
  }

  return { ok: true, profile }
}

export async function getValidSession(
  env: BffEnv,
  sessionId: string,
): Promise<
  | { ok: true; session: StoredSession; profile: ActiveUserProfile }
  | { ok: false; status: number; code: string; message: string }
> {
  const stub = env.AUTH_SESSION_STORE.get(env.AUTH_SESSION_STORE.idFromName(sessionId))
  const getRes = await stub.fetch('https://do.internal/get')

  if (!getRes.ok) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_EXPIRED',
      message: 'Session is invalid or expired.',
    }
  }

  const { session } = (await getRes.json()) as { session: StoredSession | null }
  if (!session || Date.now() >= session.expiresAt) {
    await stub.fetch('https://do.internal/revoke', { method: 'DELETE' })
    return {
      ok: false,
      status: 401,
      code: 'SESSION_EXPIRED',
      message: 'Session expired after 8 hours.',
    }
  }

  let activeSession = session
  const profileCheck = await fetchActiveProfile(env, activeSession.userId, activeSession.accessToken)

  if (!profileCheck.ok && profileCheck.status === 401) {
    const refreshRes = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: activeSession.refreshToken }),
    })

    if (!refreshRes.ok) {
      await stub.fetch('https://do.internal/revoke', { method: 'DELETE' })
      return {
        ok: false,
        status: 401,
        code: 'SESSION_EXPIRED',
        message: 'Session could not be refreshed.',
      }
    }

    const refreshed = (await refreshRes.json()) as {
      access_token: string
      refresh_token: string
    }

    const updateRes = await stub.fetch('https://do.internal/update-tokens', {
      method: 'POST',
      body: JSON.stringify({
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token,
      }),
    })

    if (!updateRes.ok) {
      return {
        ok: false,
        status: 401,
        code: 'SESSION_EXPIRED',
        message: 'Session expired.',
      }
    }

    const updatedData = (await updateRes.json()) as { session: StoredSession }
    activeSession = updatedData.session

    const retryProfile = await fetchActiveProfile(env, activeSession.userId, activeSession.accessToken)
    if (!retryProfile.ok) {
      if (retryProfile.code === 'PROFILE_INACTIVE') {
        await stub.fetch('https://do.internal/revoke', { method: 'DELETE' })
      }
      return retryProfile
    }

    return { ok: true, session: activeSession, profile: retryProfile.profile }
  }

  if (!profileCheck.ok) {
    if (profileCheck.code === 'PROFILE_INACTIVE') {
      await stub.fetch('https://do.internal/revoke', { method: 'DELETE' })
    }
    return profileCheck
  }

  return { ok: true, session: activeSession, profile: profileCheck.profile }
}
