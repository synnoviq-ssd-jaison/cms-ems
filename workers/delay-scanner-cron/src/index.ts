import { runDelayScanner, type DelayScannerEnv } from '../../../functions/_shared/delay-scanner'

export default {
  async scheduled(_controller: ScheduledController, env: DelayScannerEnv, ctx: ExecutionContext) {
    ctx.waitUntil(
      runDelayScanner(env).then((summary) => {
        console.log('[delay-scanner-cron]', JSON.stringify(summary))
      }),
    )
  },

  async fetch() {
    return new Response(JSON.stringify({ ok: true, worker: 'cms-ems-delay-scanner-cron' }), {
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
