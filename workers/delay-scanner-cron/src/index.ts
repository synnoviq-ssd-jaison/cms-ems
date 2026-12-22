import {
  getIstDateTimeParts,
  runDailyEodDigest,
  runDelayScanner,
  type DelayScannerEnv,
} from '../../../functions/_shared/delay-scanner'

export default {
  async scheduled(_controller: ScheduledController, env: DelayScannerEnv, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        const summary = await runDelayScanner(env)
        console.log('[delay-scanner-cron]', JSON.stringify(summary))

        const ist = getIstDateTimeParts()
        if (ist.weekday !== 0 && ist.timeHHMM >= '18:40') {
          const digest = await runDailyEodDigest(env)
          console.log('[daily-eod-digest]', JSON.stringify(digest))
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
