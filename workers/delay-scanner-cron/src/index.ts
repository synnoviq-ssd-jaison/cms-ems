import {
  getIstDateTimeParts,
  runDailyEodDigest,
  runDelayScanner,
  validateDelayScannerEnv,
  type DelayScannerEnv,
} from '../../../functions/_shared/delay-scanner'

function sanitizeErrorKind(err: unknown): string {
  if (err instanceof Error && err.name) {
    return err.name
  }
  return 'UnknownError'
}

export default {
  async scheduled(_controller: ScheduledController, env: DelayScannerEnv, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        const envCheck = validateDelayScannerEnv(env)
        if (!envCheck.ok) {
          console.error(
            '[delay-scanner-cron] configuration error',
            JSON.stringify({ issues: envCheck.issues }),
          )
          throw new Error(`Delay scanner configuration invalid: ${envCheck.issues.join(' ')}`)
        }

        try {
          const summary = await runDelayScanner(env)
          console.log('[delay-scanner-cron]', JSON.stringify(summary))
        } catch (err) {
          console.error(
            '[delay-scanner-cron] scanner execution failed',
            JSON.stringify({ stage: 'delay_scanner', errorType: sanitizeErrorKind(err) }),
          )
          throw new Error('Delay scanner scheduled execution failed.')
        }

        const ist = getIstDateTimeParts()
        if (ist.weekday !== 0 && ist.timeHHMM >= '18:40') {
          try {
            const digest = await runDailyEodDigest(env)
            console.log('[daily-eod-digest]', JSON.stringify(digest))
          } catch (err) {
            console.error(
              '[daily-eod-digest] digest execution failed',
              JSON.stringify({ stage: 'daily_eod_digest', errorType: sanitizeErrorKind(err) }),
            )
            throw new Error('Daily EOD digest scheduled execution failed.')
          }
        }
      })(),
    )
  },

  async fetch() {
    return new Response(JSON.stringify({ ok: true, worker: 'cms-ems-delay-scanner-cron' }), {
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
