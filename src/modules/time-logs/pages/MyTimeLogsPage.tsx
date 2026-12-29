import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatShortCode } from '@/lib/business-codes'
import { useAuth } from '@/modules/auth'
import { useMyTasks } from '@/modules/tasks/hooks/useTasks'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import { ActiveTimerBar } from '@/modules/time-logs/components/ActiveTimerBar'
import {
  formatHoursAsHoursMinutes,
  formatTimeLogDuration,
} from '@/modules/time-logs/services/time-logs.service'
import {
  useActiveTimer,
  useMyTimeLogs,
  useStartTimerMutation,
} from '@/modules/time-logs/hooks/useTimeLogs'
import {
  canStartTimerForTask,
  filterTimeLogsBySearch,
  resolveTaskDisplayTitle,
} from '@/modules/time-logs/utils/time-log-helpers'

export function MyTimeLogsPage() {
  const { user } = useAuth()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [taskFilter, setTaskFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [verification, setVerification] = useState<'all' | 'verified' | 'pending'>('all')
  const [selectedStartTaskId, setSelectedStartTaskId] = useState('')
  const [workNote, setWorkNote] = useState('')
  const [isBillable, setIsBillable] = useState(true)
  const [timerError, setTimerError] = useState<string | null>(null)

  const logsQuery = useMyTimeLogs(user?.id, {
    taskId: taskFilter !== 'all' ? taskFilter : undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    verification,
  })
  const myTasksQuery = useMyTasks(user?.id)
  const activeTimerQuery = useActiveTimer(user?.id)
  const startTimerMutation = useStartTimerMutation(user?.id)

  const myTasks = useMemo(() => myTasksQuery.data ?? [], [myTasksQuery.data])
  const tasksById = useMemo(() => {
    const map = new Map<string, TaskRecord>()
    for (const task of myTasks) {
      map.set(task.id, task)
    }
    return map
  }, [myTasks])

  const openStartableTasks = useMemo(
    () => myTasks.filter((task) => canStartTimerForTask(task, false)),
    [myTasks],
  )
  const effectiveStartTaskId =
    selectedStartTaskId && openStartableTasks.some((t) => t.id === selectedStartTaskId)
      ? selectedStartTaskId
      : (openStartableTasks[0]?.id ?? '')

  const rawLogs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])
  const logs = useMemo(
    () =>
      filterTimeLogsBySearch(rawLogs, {
        search,
        tasksById,
      }),
    [rawLogs, search, tasksById],
  )
  const { summary } = logsQuery
  const hasActiveTimer = Boolean(activeTimerQuery.data)

  const handleStartTimer = async () => {
    if (!effectiveStartTaskId) {
      return
    }
    setTimerError(null)
    try {
      await startTimerMutation.mutateAsync({
        task_id: effectiveStartTaskId,
        work_note: workNote.trim() || undefined,
        is_billable: isBillable,
      })
      setWorkNote('')
    } catch (err) {
      setTimerError(err instanceof Error ? err.message : 'Unable to start timer.')
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Time Logs</h1>
        <p className="text-sm text-muted-foreground">
          Track your recorded working hours and verification status.
        </p>
      </div>

      <ActiveTimerBar />

      {!hasActiveTimer ? (
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <select
              aria-label="Select task to start timer"
              value={effectiveStartTaskId}
              onChange={(e) => setSelectedStartTaskId(e.target.value)}
              disabled={openStartableTasks.length === 0 || startTimerMutation.isPending}
              className="h-9 min-w-[220px] flex-1 rounded-md border border-input bg-background px-3 text-sm"
            >
              {openStartableTasks.length === 0 ? (
                <option value="">No open assigned tasks available</option>
              ) : (
                openStartableTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))
              )}
            </select>
            <input
              type="text"
              value={workNote}
              onChange={(e) => setWorkNote(e.target.value)}
              placeholder="Optional work note..."
              className="h-9 min-w-[180px] flex-1 rounded-md border border-input bg-background px-3 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={isBillable}
                onChange={(e) => setIsBillable(e.target.checked)}
                className="h-4 w-4 rounded border"
              />
              Billable
            </label>
            <Button
              type="button"
              size="sm"
              disabled={!effectiveStartTaskId || startTimerMutation.isPending}
              onClick={() => void handleStartTimer()}
            >
              <Play className="mr-1.5 h-3.5 w-3.5" />
              {startTimerMutation.isPending ? 'Starting...' : 'Start Timer'}
            </Button>
          </div>
          {timerError ? <p className="text-xs text-destructive">{timerError}</p> : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Today (IST)</p>
          <p className="mt-1 text-2xl font-semibold">{formatHoursAsHoursMinutes(summary.dailyHours)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Last 7 Days</p>
          <p className="mt-1 text-2xl font-semibold">{formatHoursAsHoursMinutes(summary.weeklyHours)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Verified Hours</p>
          <p className="mt-1 text-2xl font-semibold">{formatHoursAsHoursMinutes(summary.verifiedHours)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Pending Verification</p>
          <p className="mt-1 text-2xl font-semibold">{formatHoursAsHoursMinutes(summary.pendingHours)}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by task or note..."
          className="h-9 min-w-[200px] flex-1 rounded-md border border-input bg-background px-3 text-sm"
        />
        <select
          aria-label="Filter by task"
          value={taskFilter}
          onChange={(e) => setTaskFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Tasks</option>
          {myTasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </select>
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
                <th className="px-4 py-3 font-medium">Task</th>
                <th className="px-4 py-3 font-medium">Hours</th>
                <th className="px-4 py-3 font-medium">Billable</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((log) => {
                const taskTitle = resolveTaskDisplayTitle(log.task_id, tasksById)
                return (
                  <tr key={log.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div>{log.log_date}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {formatShortCode('TML', log.id, (log as typeof log & { short_code?: string | null }).short_code)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/tasks/${log.task_id}`} className="font-medium hover:underline">
                        {taskTitle !== log.task_id ? taskTitle : formatShortCode('TSK', log.task_id)}
                      </Link>
                      {taskTitle !== log.task_id ? null : (
                        <p className="font-mono text-[11px] text-muted-foreground" title={log.task_id}>
                          {formatShortCode('TSK', log.task_id)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatTimeLogDuration(log)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={log.is_billable ? 'success' : 'outline'}>
                        {log.is_billable ? 'Billable' : 'Non-billable'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {log.verified_at ? 'Verified' : 'Pending'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{log.work_note ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
