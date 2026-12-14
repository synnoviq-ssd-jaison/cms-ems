import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import {
  useTimeLogs,
  useVerifyTimeLogMutation,
} from '@/modules/time-logs/hooks/useTimeLogs'

export function TimeLogsManagementPage() {
  const { user } = useAuth()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [verification, setVerification] = useState<'all' | 'verified' | 'pending'>('pending')
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const logsQuery = useTimeLogs({
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    verification,
  })
  const verifyMutation = useVerifyTimeLogMutation()

  const canVerify =
    user?.role === 'director' ||
    user?.role === 'system_manager' ||
    user?.role === 'dept_lead'

  const logs = logsQuery.data ?? []

  const handleVerify = async (logId: string) => {
    setVerifyError(null)
    try {
      await verifyMutation.mutateAsync(logId)
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Unable to verify time log.')
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Time Logs Management</h1>
        <p className="text-sm text-muted-foreground">
          Review and verify employee time logs.
        </p>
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
          <option value="pending">Pending Verification</option>
          <option value="verified">Verified</option>
          <option value="all">All Logs</option>
        </select>
      </div>

      {verifyError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {verifyError}
        </div>
      ) : null}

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
          No time logs match the current filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Employee ID</th>
                <th className="px-4 py-3 font-medium">Task ID</th>
                <th className="px-4 py-3 font-medium">Hours</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">{log.log_date}</td>
                  <td className="px-4 py-3 font-mono text-xs">{log.user_id}</td>
                  <td className="px-4 py-3 font-mono text-xs">{log.task_id}</td>
                  <td className="px-4 py-3">
                    {log.ended_at ? `${log.hours_spent ?? 0}h` : 'Running'}
                  </td>
                  <td className="px-4 py-3">
                    {log.verified_at ? 'Verified' : 'Pending'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canVerify && !log.verified_at && log.ended_at ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={verifyMutation.isPending}
                        onClick={() => void handleVerify(log.id)}
                      >
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                        Verify
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
