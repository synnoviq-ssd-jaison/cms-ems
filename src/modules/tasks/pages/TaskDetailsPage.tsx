import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AttachmentUploader } from '@/components/shared/AttachmentUploader'
import { formatUserAttribution } from '@/lib/user-attribution'
import { useAuth } from '@/modules/auth'
import { useUserAttributionDirectory } from '@/modules/users/hooks/useEmployeeDirectory'
import { useTask } from '@/modules/tasks/hooks/useTasks'
import {
  ActiveTimerBar,
  canStartTimerForTask,
  useActiveTimer,
  useStartTimerMutation,
} from '@/modules/time-logs'

function formatTaskTimestamp(iso?: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function TaskDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const taskQuery = useTask(id)
  const employeesQuery = useUserAttributionDirectory()
  const activeTimerQuery = useActiveTimer(user?.id)
  const startTimerMutation = useStartTimerMutation(user?.id)
  const employeesById = useMemo(
    () => new Map((employeesQuery.data ?? []).map((emp) => [emp.id, emp])),
    [employeesQuery.data],
  )

  const [workNote, setWorkNote] = useState('')
  const [isBillable, setIsBillable] = useState(true)
  const [timerError, setTimerError] = useState<string | null>(null)

  const backTo = user?.role === 'employee' ? '/my-tasks' : '/tasks'
  const backLabel = user?.role === 'employee' ? 'Back to My Tasks' : 'Back to Tasks'
  const hasActiveTimer = Boolean(activeTimerQuery.data)

  if (taskQuery.isLoading) {
    return (
      <main className="mx-auto max-w-4xl p-6 text-sm text-muted-foreground">
        Loading task details...
      </main>
    )
  }

  if (taskQuery.isError || !taskQuery.data) {
    return (
      <main className="mx-auto max-w-4xl space-y-4 p-6">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {taskQuery.error instanceof Error ? taskQuery.error.message : 'Task not found.'}
        </div>
        <Link to={backTo} className="inline-flex items-center gap-1 text-sm underline">
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      </main>
    )
  }

  const task = taskQuery.data
  const canStart = canStartTimerForTask(task, hasActiveTimer)

  const handleStartTimer = async () => {
    setTimerError(null)
    try {
      await startTimerMutation.mutateAsync({
        task_id: task.id,
        work_note: workNote.trim() || undefined,
        is_billable: isBillable,
      })
      setWorkNote('')
    } catch (err) {
      setTimerError(err instanceof Error ? err.message : 'Unable to start timer.')
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="space-y-1">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{task.title}</h1>
      </div>

      <ActiveTimerBar taskTitle={task.title} />

      {!hasActiveTimer ? (
        <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <input
              type="text"
              value={workNote}
              onChange={(e) => setWorkNote(e.target.value)}
              placeholder="Optional work note..."
              className="h-9 min-w-[200px] flex-1 rounded-md border border-input bg-background px-3 text-sm"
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
          </div>
          <Button
            type="button"
            size="sm"
            disabled={!canStart || startTimerMutation.isPending}
            onClick={() => void handleStartTimer()}
          >
            <Play className="mr-1.5 h-3.5 w-3.5" />
            {startTimerMutation.isPending ? 'Starting...' : 'Start Timer'}
          </Button>
        </div>
      ) : null}

      {timerError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {timerError}
        </div>
      ) : null}

      <div className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">Status</p>
          <p className="text-sm font-medium capitalize">{task.status.replace('_', ' ')}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Priority</p>
          <p className="text-sm font-medium capitalize">{task.priority}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Assigned By</p>
          <p className="text-sm font-medium">
            {formatUserAttribution(task.assigned_by, employeesById, 'N/A')}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Assigned To</p>
          <p className="text-sm font-medium">
            {formatUserAttribution(task.assignee_id, employeesById, 'N/A')}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Due Date</p>
          <p className="text-sm font-medium">{task.due_date}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Estimated Hours</p>
          <p className="text-sm font-medium">{task.est_hours}h</p>
        </div>
        {task.start_at || task.end_at ? (
          <>
            <div>
              <p className="text-xs text-muted-foreground">Start Date & Time</p>
              <p className="text-sm font-medium">
                {formatTaskTimestamp(task.start_at) ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">End Date & Time</p>
              <p className="text-sm font-medium">
                {formatTaskTimestamp(task.end_at) ?? '—'}
              </p>
            </div>
          </>
        ) : null}
        <div className="sm:col-span-2">
          <p className="text-xs text-muted-foreground">Definition of Done</p>
          <p className="mt-1 text-sm">{task.dod_criteria}</p>
        </div>
        {task.is_blocker ? (
          <div className="sm:col-span-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
            <p className="font-medium">Blocker: {task.blocker_reason ?? 'Blocked'}</p>
            {task.blocker_impact ? <p className="mt-1">Impact: {task.blocker_impact}</p> : null}
          </div>
        ) : null}
        {task.is_revision ? (
          <div className="sm:col-span-2 rounded-md border p-3 text-xs">
            <p className="font-medium">Revision Approval: {task.revision_approval}</p>
            {task.feedback_source ? <p className="mt-1">Source: {task.feedback_source}</p> : null}
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <AttachmentUploader
          entityType="task"
          entityId={task.id}
          title="Task Reference Docs & Links"
          readOnly={user?.role === 'employee'}
          compact
        />
        <AttachmentUploader
          entityType="task_submission"
          entityId={task.id}
          title="Completion & Review Submission Reports"
          readOnly={user?.role !== 'employee' && task.assignee_id !== user?.id}
          compact
        />
      </div>
    </main>
  )
}
