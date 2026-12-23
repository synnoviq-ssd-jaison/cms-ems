import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { timingSafeSecretEqual } from '../_shared/timing-safe'
import {
  type DelayScannerEnv,
  type DelayScannerSummary,
  type DailyEodDigestSummary,
  validateDelayScannerEnv,
} from '../_shared/delay-scanner'
import type { ActiveUserProfile, StoredSession } from '../_shared/session'
import { handleScanDelaysPost, type ScanDelaysEnv } from '../api/audit/scan-delays'

const mockRunDelayScanner = vi.fn<(env: DelayScannerEnv) => Promise<DelayScannerSummary>>()
const mockRunDailyEodDigest = vi.fn<(env: DelayScannerEnv) => Promise<DailyEodDigestSummary>>()
const mockGetIstDateTimeParts = vi.fn()

vi.mock('../_shared/delay-scanner', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../_shared/delay-scanner')>()
  return {
    ...actual,
    runDelayScanner: (env: DelayScannerEnv) => mockRunDelayScanner(env),
    runDailyEodDigest: (env: DelayScannerEnv) => mockRunDailyEodDigest(env),
    getIstDateTimeParts: () => mockGetIstDateTimeParts(),
  }
})

import cronWorker from '../../workers/delay-scanner-cron/src/index'

const TEST_ORIGIN = 'https://cms.synnoviq.test'
const TEST_CRON_SECRET = 'cron-secret-super-token-value-123456'

const BASE_SUMMARY: DelayScannerSummary = {
  skipped: false,
  istDate: '2026-12-22',
  istTime: '11:45',
  alertsCreated: 2,
  dedupedCount: 1,
  notificationErrors: 0,
}

const BASE_DIGEST: DailyEodDigestSummary = {
  skipped: false,
  istDate: '2026-12-22',
  istTime: '18:50',
  totalActiveEmployees: 10,
  checkedInCount: 9,
  onLeaveCount: 1,
  absentCount: 0,
  lateLoginsCount: 1,
  overBreaksCount: 0,
  deliveryStatus: 'sent',
}

function makeEnv(overrides?: Partial<ScanDelaysEnv>): ScanDelaysEnv {
  return {
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'test-anon-key-value',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-secret-value',
    DIRECTOR_EMAIL: 'director@synnoviq.test',
    COMPANY_EMAIL: 'company@synnoviq.test',
    APP_ORIGIN: TEST_ORIGIN,
    CRON_SECRET: TEST_CRON_SECRET,
    AUTH_SESSION_STORE: {} as DurableObjectNamespace,
    AUTH_RATE_LIMIT: {} as DurableObjectNamespace,
    ...overrides,
  }
}

function makeProfile(
  role: ActiveUserProfile['role'],
  isActive = true,
): ActiveUserProfile {
  return {
    id: `user-${role}`,
    email: `${role}@synnoviq.test`,
    full_name: `Test ${role}`,
    role,
    is_active: isActive,
    department: 'Engineering',
    daily_capacity_hrs: 8,
  }
}

function makeSession(userId: string): StoredSession {
  return {
    sessionId: 'sess-123',
    accessToken: 'access-tok',
    refreshToken: 'refresh-tok',
    userId,
    email: `${userId}@synnoviq.test`,
    createdAt: Date.now() - 1000,
    expiresAt: Date.now() + 60_000,
  }
}

function makeCookieRequest(): Request {
  return new Request(`${TEST_ORIGIN}/api/audit/scan-delays`, {
    method: 'POST',
    headers: {
      Origin: TEST_ORIGIN,
      Cookie: 'cms_ems_sid=sess-123',
    },
  })
}

function makeBearerRequest(token: string): Request {
  return new Request(`${TEST_ORIGIN}/api/audit/scan-delays`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

describe('timingSafeSecretEqual', () => {
  it('accepts identical trimmed secrets and rejects mismatches, different lengths, and empty values', async () => {
    expect(await timingSafeSecretEqual('abc-123', 'abc-123')).toBe(true)
    expect(await timingSafeSecretEqual('  abc-123  ', 'abc-123')).toBe(true)
    expect(await timingSafeSecretEqual('abc-123', 'abc-124')).toBe(false)
    expect(await timingSafeSecretEqual('short', 'much-longer-secret')).toBe(false)
    expect(await timingSafeSecretEqual('', '')).toBe(false)
    expect(await timingSafeSecretEqual('   ', '   ')).toBe(false)
    expect(await timingSafeSecretEqual('token', undefined)).toBe(false)
    expect(await timingSafeSecretEqual(null, 'token')).toBe(false)
  })
})

describe('validateDelayScannerEnv', () => {
  it('passes for complete valid env and reports missing/invalid keys without leaking secrets', () => {
    expect(
      validateDelayScannerEnv(makeEnv(), { requireAnonKey: true }),
    ).toEqual({ ok: true, issues: [] })

    const invalid = validateDelayScannerEnv(
      {
        SUPABASE_URL: 'ftp://bad.example.com',
        SUPABASE_ANON_KEY: '',
        SUPABASE_SERVICE_ROLE_KEY: '   ',
        DIRECTOR_EMAIL: 'not-an-email-secret',
        COMPANY_EMAIL: '',
      },
      { requireAnonKey: true },
    )
    expect(invalid.ok).toBe(false)
    expect(invalid.issues).toEqual([
      'SUPABASE_URL must use http or https.',
      'SUPABASE_ANON_KEY is missing.',
      'SUPABASE_SERVICE_ROLE_KEY is missing.',
      'DIRECTOR_EMAIL is invalid.',
      'COMPANY_EMAIL is missing.',
    ])
    expect(invalid.issues.join(' ')).not.toContain('not-an-email-secret')
    expect(invalid.issues.join(' ')).not.toContain('ftp://bad.example.com')
  })
})

describe('POST /api/audit/scan-delays (CRON-01 & CRON-03)', () => {
  beforeEach(() => {
    mockRunDelayScanner.mockReset()
    mockRunDailyEodDigest.mockReset()
    mockGetIstDateTimeParts.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(['director', 'system_manager'] as const)(
    'authorizes active %s via profile.role cookie session and returns scanner summary',
    async (role) => {
      const profile = makeProfile(role, true)
      const getSession = vi.fn().mockResolvedValue({
        ok: true,
        session: makeSession(profile.id),
        profile,
      })
      const runScanner = vi.fn().mockResolvedValue(BASE_SUMMARY)

      const res = await handleScanDelaysPost(makeCookieRequest(), makeEnv(), {
        getSession,
        runScanner,
      })

      expect(res.status).toBe(200)
      expect(await res.json()).toEqual(BASE_SUMMARY)
      expect(getSession).toHaveBeenCalledTimes(1)
      expect(runScanner).toHaveBeenCalledTimes(1)
    },
  )

  it.each(['employee', 'dept_lead'] as const)(
    'rejects unauthorized %s role with 401',
    async (role) => {
      const profile = makeProfile(role, true)
      const getSession = vi.fn().mockResolvedValue({
        ok: true,
        session: makeSession(profile.id),
        profile,
      })
      const runScanner = vi.fn()

      const res = await handleScanDelaysPost(makeCookieRequest(), makeEnv(), {
        getSession,
        runScanner,
      })

      expect(res.status).toBe(401)
      expect(runScanner).not.toHaveBeenCalled()
    },
  )

  it('rejects inactive director profile, missing session cookie, and invalid session', async () => {
    const runScanner = vi.fn()

    // Inactive profile
    const inactiveRes = await handleScanDelaysPost(makeCookieRequest(), makeEnv(), {
      getSession: vi.fn().mockResolvedValue({
        ok: true,
        session: makeSession('user-dir'),
        profile: makeProfile('director', false),
      }),
      runScanner,
    })
    expect(inactiveRes.status).toBe(401)

    // Missing cookie
    const noCookieReq = new Request(`${TEST_ORIGIN}/api/audit/scan-delays`, {
      method: 'POST',
      headers: { Origin: TEST_ORIGIN },
    })
    const noCookieRes = await handleScanDelaysPost(noCookieReq, makeEnv(), {
      getSession: vi.fn(),
      runScanner,
    })
    expect(noCookieRes.status).toBe(401)

    // Invalid/expired session
    const expiredRes = await handleScanDelaysPost(makeCookieRequest(), makeEnv(), {
      getSession: vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        code: 'SESSION_EXPIRED',
        message: 'Session expired.',
      }),
      runScanner,
    })
    expect(expiredRes.status).toBe(401)
    expect(runScanner).not.toHaveBeenCalled()
  })

  it('authorizes valid CRON_SECRET and rejects invalid, different-length, and unconfigured secrets', async () => {
    const runScanner = vi.fn().mockResolvedValue(BASE_SUMMARY)

    const validRes = await handleScanDelaysPost(
      makeBearerRequest(TEST_CRON_SECRET),
      makeEnv(),
      { runScanner },
    )
    expect(validRes.status).toBe(200)
    expect(runScanner).toHaveBeenCalledTimes(1)

    const wrongSameLen = `${TEST_CRON_SECRET.slice(0, -1)}X`
    const invalidRes = await handleScanDelaysPost(
      makeBearerRequest(wrongSameLen),
      makeEnv(),
      { runScanner },
    )
    expect(invalidRes.status).toBe(401)

    const diffLenRes = await handleScanDelaysPost(makeBearerRequest('short'), makeEnv(), {
      runScanner,
    })
    expect(diffLenRes.status).toBe(401)

    const missingSecretRes = await handleScanDelaysPost(
      makeBearerRequest(TEST_CRON_SECRET),
      makeEnv({ CRON_SECRET: undefined }),
      { runScanner },
    )
    expect(missingSecretRes.status).toBe(401)
    expect(runScanner).toHaveBeenCalledTimes(1)
  })

  it('returns 500 CONFIG_ERROR when required runtime env is missing without exposing secrets', async () => {
    const runScanner = vi.fn()
    const res = await handleScanDelaysPost(
      makeBearerRequest(TEST_CRON_SECRET),
      makeEnv({ COMPANY_EMAIL: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined }),
      { runScanner },
    )

    expect(res.status).toBe(500)
    const body = await res.json()
    expect(body).toMatchObject({ error: { code: 'CONFIG_ERROR' } })
    const serialized = JSON.stringify(body)
    expect(serialized).toContain('COMPANY_EMAIL')
    expect(serialized).toContain('SUPABASE_SERVICE_ROLE_KEY')
    expect(serialized).not.toContain(TEST_CRON_SECRET)
    expect(runScanner).not.toHaveBeenCalled()
  })

  it('returns sanitized 500 SCANNER_ERROR when runDelayScanner throws', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const runScanner = vi
      .fn()
      .mockRejectedValue(
        new Error('DB crash leaked test-service-role-secret-value for emp@synnoviq.test'),
      )

    const res = await handleScanDelaysPost(
      makeBearerRequest(TEST_CRON_SECRET),
      makeEnv(),
      { runScanner },
    )

    expect(res.status).toBe(500)
    const text = await res.text()
    expect(text).toContain('SCANNER_ERROR')
    expect(text).toContain('Delay scanner execution failed.')
    expect(text).not.toContain('test-service-role-secret-value')
    expect(text).not.toContain('emp@synnoviq.test')
    expect(text).not.toContain('DB crash')
    expect(consoleError).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain('test-service-role-secret-value')
  })
})

describe('delay-scanner Cron Worker (CRON-02)', () => {
  beforeEach(() => {
    mockRunDelayScanner.mockReset()
    mockRunDailyEodDigest.mockReset()
    mockGetIstDateTimeParts.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function captureWaitUntil() {
    let pending: Promise<unknown> | null = null
    const ctx = {
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise
      },
      passThroughOnException: () => {},
    } as unknown as ExecutionContext
    return { ctx, getPromise: () => pending! }
  }

  it('validates env before execution, logs sanitized error, and rejects waitUntil on missing config', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { ctx, getPromise } = captureWaitUntil()

    await cronWorker.scheduled(
      {} as ScheduledController,
      {
        ...makeEnv(),
        DIRECTOR_EMAIL: '',
        SUPABASE_SERVICE_ROLE_KEY: '',
      } as DelayScannerEnv,
      ctx,
    )

    await expect(getPromise()).rejects.toThrow('Delay scanner configuration invalid')
    expect(mockRunDelayScanner).not.toHaveBeenCalled()
    expect(mockRunDailyEodDigest).not.toHaveBeenCalled()
    expect(consoleError).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(TEST_CRON_SECRET)
  })

  it('runs scanner during daytime window and runs EOD digest after 18:40 IST on Mon-Sat', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    mockRunDelayScanner.mockResolvedValue(BASE_SUMMARY)
    mockRunDailyEodDigest.mockResolvedValue(BASE_DIGEST)

    // Daytime (11:45 IST) -> scanner only
    mockGetIstDateTimeParts.mockReturnValue({ dateStr: '2026-12-22', timeHHMM: '11:45', weekday: 2 })
    const daytime = captureWaitUntil()
    await cronWorker.scheduled({} as ScheduledController, makeEnv() as DelayScannerEnv, daytime.ctx)
    await daytime.getPromise()
    expect(mockRunDelayScanner).toHaveBeenCalledTimes(1)
    expect(mockRunDailyEodDigest).not.toHaveBeenCalled()

    // Evening (18:50 IST) -> scanner + EOD digest
    mockGetIstDateTimeParts.mockReturnValue({ dateStr: '2026-12-22', timeHHMM: '18:50', weekday: 2 })
    const evening = captureWaitUntil()
    await cronWorker.scheduled({} as ScheduledController, makeEnv() as DelayScannerEnv, evening.ctx)
    await evening.getPromise()
    expect(mockRunDelayScanner).toHaveBeenCalledTimes(2)
    expect(mockRunDailyEodDigest).toHaveBeenCalledTimes(1)
  })

  it('logs sanitized error and propagates rejection when runDelayScanner fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockRunDelayScanner.mockRejectedValue(
      new Error('Fatal leak test-service-role-secret-value emp@synnoviq.test'),
    )

    const { ctx, getPromise } = captureWaitUntil()
    await cronWorker.scheduled({} as ScheduledController, makeEnv() as DelayScannerEnv, ctx)

    await expect(getPromise()).rejects.toThrow('Delay scanner scheduled execution failed.')
    expect(mockRunDailyEodDigest).not.toHaveBeenCalled()
    expect(consoleError).toHaveBeenCalledTimes(1)
    const logged = JSON.stringify(consoleError.mock.calls)
    expect(logged).not.toContain('test-service-role-secret-value')
    expect(logged).not.toContain('emp@synnoviq.test')
    expect(logged).not.toContain('Fatal leak')
  })

  it('logs sanitized error and propagates rejection when runDailyEodDigest fails', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockRunDelayScanner.mockResolvedValue(BASE_SUMMARY)
    mockRunDailyEodDigest.mockRejectedValue(
      new Error('Resend leaked test-service-role-secret-value'),
    )
    mockGetIstDateTimeParts.mockReturnValue({ dateStr: '2026-12-22', timeHHMM: '18:50', weekday: 2 })

    const { ctx, getPromise } = captureWaitUntil()
    await cronWorker.scheduled({} as ScheduledController, makeEnv() as DelayScannerEnv, ctx)

    await expect(getPromise()).rejects.toThrow('Daily EOD digest scheduled execution failed.')
    expect(consoleError).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain('test-service-role-secret-value')
  })
})
