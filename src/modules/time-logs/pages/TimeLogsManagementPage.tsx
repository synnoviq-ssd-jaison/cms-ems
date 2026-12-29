import { useMemo, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatShortCode } from '@/lib/business-codes'
import { useAuth } from '@/modules/auth'
import { useTasks } from '@/modules/tasks/hooks/useTasks'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import {
  useTimeLogs,
  useVerifyTimeLogMutation,
} from '@/modules/time-logs/hooks/useTimeLogs'
import { formatTimeLogDuration } from '@/modules/time-logs/services/time-logs.service'
import {
  canVerifyTimeLog,
  filterTimeLogsBySearch,
  isSelfTimeLog,
  resolveEmployeeDisplayName,
  resolveTaskDisplayTitle,
} from '@/modules/time-logs/utils/time-log-helpers'
import { useDirectoryEmployees } from '@/modules/users/hooks/useEmployeeDirectory'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

export function TimeLogsManagementPage() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [employeeFilter, setEmployeeFilter] = useState('all')
  const [taskFilter, setTaskFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [verification, setVerification] = useState<'all' | 'verified' | 'pending'>('pending')
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const logsQuery = useTimeLogs({
    userId: employeeFilter !== 'all' ? employeeFilter : undefined,
    taskId: taskFilter !== 'all' ? taskFilter : undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    verification,
  })
  const employeesQuery = useDirectoryEmployees({})
  const tasksQuery = useTasks({})
  const verifyMutation = useVerifyTimeLogMutation()

  const employees = useMemo(() => employeesQuery.data ?? [], [employeesQuery.data])
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])

  const employeesById = useMemo(() => {
    const map = new Map<string, EmployeeRecord>()
    for (const emp of employees) {
      map.set(emp.id, emp)
    }
    return map
  }, [employees])

  const tasksById = useMemo(() => {
    const map = new Map<string, TaskRecord>()
    for (const task of tasks) {
      map.set(task.id, task)
    }
    return map
  }, [tasks])

  const rawLogs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])
  const logs = useMemo(
    () =>
      filterTimeLogsBySearch(rawLogs, {
        search,
        employeesById,
        tasksById,
      }),
    [rawLogs, search, employeesById, tasksById],
  )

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

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search employee, task, or note..."
          className="h-9 min-w-[200px] flex-1 rounded-md border border-input bg-background px-3 text-sm"
        />
        <select
          aria-label="Filter by employee"
          value={employeeFilter}
          onChange={(e) => setEmployeeFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Employees</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.full_name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by task"
          value={taskFilter}
          onChange={(e) => setTaskFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Tasks</option>
          {tasks.map((task) => (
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
                <th className="px-4 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Task</th>
                <th className="px-4 py-3 font-medium">Hours</th>
                <th className="px-4 py-3 font-medium">Billable</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Note</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((log) => {
                const employeeName = resolveEmployeeDisplayName(log.user_id, employeesById)
                const taskTitle = resolveTaskDisplayTitle(log.task_id, tasksById)
                const isOwnLog = isSelfTimeLog(user?.id, log)
                const canVerify = canVerifyTimeLog(user, log)

                return (
                  <tr key={log.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div>{log.log_date}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {formatShortCode('TML', log.id, (log as typeof log & { short_code?: string | null }).short_code)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-foreground">
                          {employeeName !== log.user_id ? employeeName : formatShortCode('EMP', log.user_id)}
                        </span>
                        {isOwnLog ? <Badge variant="info">You</Badge> : null}
                      </div>
                      {employeeName === log.user_id ? (
                        <p className="font-mono text-[11px] text-muted-foreground" title={log.user_id}>
                          {formatShortCode('EMP', log.user_id)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-foreground">
                        {taskTitle !== log.task_id ? taskTitle : formatShortCode('TSK', log.task_id)}
                      </span>
                      {taskTitle === log.task_id ? (
                        <p className="font-mono text-[11px] text-muted-foreground" title={log.task_id}>
                          {formatShortCode('TSK', log.task_id)}
                        </p>
                      ) : null}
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
                    <td className="px-4 py-3 text-right">
                      {canVerify ? (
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
                      ) : isOwnLog && !log.verified_at && log.ended_at ? (
                        <span className="text-xs text-muted-foreground">Self-verify blocked</span>
                      ) : null}
                    </td>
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
