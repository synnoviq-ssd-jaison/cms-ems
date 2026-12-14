import { useState } from 'react'
import { useAuth } from '@/modules/auth'
import { ActiveTimerBar } from '@/modules/time-logs/components/ActiveTimerBar'
import { useMyTimeLogs } from '@/modules/time-logs/hooks/useTimeLogs'

export function MyTimeLogsPage() {
  const { user } = useAuth()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [verification, setVerification] = useState<'all' | 'verified' | 'pending'>('all')

  const logsQuery = useMyTimeLogs(user?.id, {
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    verification,
  })

  const logs = logsQuery.data ?? []
  const { summary } = logsQuery

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Time Logs</h1>
        <p className="text-sm text-muted-foreground">
          Track your recorded working hours and verification status.
        </p>
      </div>

      <ActiveTimerBar />

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Today (IST)</p>
          <p className="mt-1 text-2xl font-semibold">{summary.dailyHours}h</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Last 7 Days</p>
          <p className="mt-1 text-2xl font-semibold">{summary.weeklyHours}h</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Verified Hours</p>
          <p className="mt-1 text-2xl font-semibold">{summary.verifiedHours}h</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Pending Verification</p>
          <p className="mt-1 text-2xl font-semibold">{summary.pendingHours}h</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        />
        <select
          value={verification}
          onChange={(e) =>
            setVerification(e.target.value as 'all' | 'verified' | 'pending')
          }
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Logs</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      {logsQuery.isLoading ? (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Loading time logs...
        </div>
      ) : logsQuery.isError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {logsQuery.error instanceof Error ? logsQuery.error.message : 'Failed to load logs.'}
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No time logs found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Task ID</th>
                <th className="px-4 py-3 font-medium">Hours</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">{log.log_date}</td>
                  <td className="px-4 py-3 font-mono text-xs">{log.task_id}</td>
                  <td className="px-4 py-3">
                    {log.ended_at ? `${log.hours_spent ?? 0}h` : 'Running'}
                  </td>
                  <td className="px-4 py-3">
                    {log.verified_at ? 'Verified' : 'Pending'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{log.work_note ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
