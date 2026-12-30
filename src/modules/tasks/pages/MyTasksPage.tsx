import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AttachmentUploader } from '@/components/shared/AttachmentUploader'
import { formatUserAttribution } from '@/lib/user-attribution'
import { useAuth } from '@/modules/auth'
import { useUserAttributionDirectory } from '@/modules/users/hooks/useEmployeeDirectory'
import { useMyTasks, useUpdateMyTaskMutation } from '@/modules/tasks/hooks/useTasks'
import type { UpdateMyTaskPayload } from '@/modules/tasks/schemas/tasks.schemas'
type EmployeeTaskStatus = UpdateMyTaskPayload['next_status']

function formatTaskTimestamp(iso?: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import {
  requiresTransitionDetails,
  validateMyTaskTransition,
} from '@/modules/tasks/utils/task-helpers'
import {
  ActiveTimerBar,
  canStartTimerForTask,
  useActiveTimer,
  useStartTimerMutation,
} from '@/modules/time-logs'

export function MyTasksPage() {
  const { user } = useAuth()
  const myTasksQuery = useMyTasks(user?.id)
  const employeesQuery = useUserAttributionDirectory()
  const activeTimerQuery = useActiveTimer(user?.id)
  const startTimerMutation = useStartTimerMutation(user?.id)
  const updateMyTaskMutation = useUpdateMyTaskMutation()
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [pendingTransition, setPendingTransition] = useState<{
    task: TaskRecord
    nextStatus: EmployeeTaskStatus
  } | null>(null)
  const [transitionNote, setTransitionNote] = useState('')
  const [transitionProof, setTransitionProof] = useState('')
  const [transitionError, setTransitionError] = useState<string | null>(null)

  const tasks = myTasksQuery.data ?? []
  const hasActiveTimer = Boolean(activeTimerQuery.data)
  const employeesById = useMemo(
    () => new Map((employeesQuery.data ?? []).map((emp) => [emp.id, emp])),
    [employeesQuery.data],
  )

  const handleStatusChange = async (task: TaskRecord, nextStatus: EmployeeTaskStatus) => {
    setActionError(null)
    setActionNotice(null)

    if (nextStatus === task.status) {
      return
    }

    if (requiresTransitionDetails(nextStatus)) {
      setPendingTransition({ task, nextStatus })
      setTransitionNote(task.blocker_reason ?? '')
      setTransitionProof(task.evidence_url ?? '')
      setTransitionError(null)
      return
    }

    const validation = validateMyTaskTransition({
      task: task.id,
      next_status: nextStatus,
      note: '',
      proof: '',
    })

    if (!validation.ok) {
      setActionError(validation.message)
      return
    }

    try {
      await updateMyTaskMutation.mutateAsync(validation.data)
      setActionNotice(`Updated "${task.title}" status to ${nextStatus.replace('_', ' ')}.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update task status.')
    }
  }

  const handleTransitionSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pendingTransition) return
    setTransitionError(null)

    const validation = validateMyTaskTransition({
      task: pendingTransition.task.id,
      next_status: pendingTransition.nextStatus,
      note: transitionNote,
      proof: transitionProof,
    })

    if (!validation.ok) {
      setTransitionError(validation.message)
      return
    }

    try {
      await updateMyTaskMutation.mutateAsync(validation.data)
      setActionNotice(
        `Updated "${pendingTransition.task.title}" to ${pendingTransition.nextStatus.replace('_', ' ')}.`,
      )
      setPendingTransition(null)
      setTransitionNote('')
      setTransitionProof('')
    } catch (err) {
      setTransitionError(
        err instanceof Error ? err.message : 'Unable to update task status.',
      )
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Tasks</h1>
        <p className="text-sm text-muted-foreground">
          Tasks assigned to your account.
        </p>
      </div>

      <ActiveTimerBar />

      {actionNotice ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {actionNotice}
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {actionError}
        </div>
      ) : null}

      {myTasksQuery.isLoading ? (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Loading your tasks...
        </div>
      ) : myTasksQuery.isError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {myTasksQuery.error instanceof Error
            ? myTasksQuery.error.message
            : 'Failed to load tasks.'}
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          You have no assigned tasks.
        </div>
      ) : (
        <div className="divide-y rounded-lg border">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <Link to={`/tasks/${task.id}`} className="font-medium hover:underline">
                  {task.title}
                </Link>
                <p className="text-xs text-muted-foreground">
                  Due: {task.due_date} · Priority: {task.priority} · Est: {task.est_hours}h
                </p>
                <p className="text-xs text-muted-foreground">
                  Assigned By: {formatUserAttribution(task.assigned_by, employeesById, 'N/A')} · Assigned To:{' '}
                  {formatUserAttribution(task.assignee_id, employeesById, 'N/A')}
                </p>
                {task.start_at || task.end_at ? (
                  <p className="text-xs text-muted-foreground">
                    Start: {formatTaskTimestamp(task.start_at) ?? '—'} · End:{' '}
                    {formatTaskTimestamp(task.end_at) ?? '—'}
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">DoD: {task.dod_criteria}</p>
                <div className="pt-1">
                  <AttachmentUploader
                    entityType="task"
                    entityId={task.id}
                    title="Task Attachments"
                    readOnly
                    compact
                    hideWhenEmpty
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  title={
                    hasActiveTimer
                      ? 'Stop your active timer before starting another.'
                      : task.status === 'done'
                        ? 'Completed tasks cannot start a timer.'
                        : 'Start work timer'
                  }
                  disabled={!canStartTimerForTask(task, hasActiveTimer) || startTimerMutation.isPending}
                  onClick={() =>
                    void startTimerMutation
                      .mutateAsync({ task_id: task.id })
                      .catch((err) =>
                        setActionError(
                          err instanceof Error ? err.message : 'Unable to start timer.',
                        ),
                      )
                  }
                >
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                  Start Timer
                </Button>
                <select
                  aria-label={`Status for ${task.title}`}
                  value={task.status}
                  disabled={updateMyTaskMutation.isPending}
                  onChange={(e) => void handleStatusChange(task, e.target.value as EmployeeTaskStatus)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm capitalize"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="blocked">Blocked</option>
                  <option value="review">Submit for Review</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {pendingTransition ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleTransitionSubmit}
            noValidate
            className="w-full max-w-md space-y-4 rounded-lg border bg-background p-6 shadow-lg"
          >
            <div>
              <h2 className="text-lg font-semibold capitalize">
                {pendingTransition.nextStatus === 'review'
                  ? 'Submit Task for Review'
                  : `Mark Task as ${pendingTransition.nextStatus.replace('_', ' ')}`}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {pendingTransition.task.title}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium">
                {pendingTransition.nextStatus === 'blocked'
                  ? 'Blocker Reason / Note *'
                  : 'Completion Note (Optional)'}
              </label>
              <textarea
                rows={3}
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                placeholder={
                  pendingTransition.nextStatus === 'blocked'
                    ? 'Describe what is blocking progress...'
                    : 'Optional completion summary...'
                }
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium">
                {pendingTransition.nextStatus === 'review'
                  ? 'Definition of Done Proof / Reference *'
                  : 'Reference / Evidence Link (Optional)'}
              </label>
              <input
                type="text"
                value={transitionProof}
                onChange={(e) => setTransitionProof(e.target.value)}
                placeholder={
                  pendingTransition.nextStatus === 'review'
                    ? 'e.g. PR URL, commit hash, or verified deliverable note'
                    : 'Optional link or reference...'
                }
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>

            <AttachmentUploader
              entityType="task_submission"
              entityId={pendingTransition.task.id}
              title={
                pendingTransition.nextStatus === 'review'
                  ? 'Completion Report & Proof Files / Links'
                  : 'Supporting Files / Links (Optional)'
              }
              compact
            />

            {transitionError ? (
              <p className="text-xs text-destructive">{transitionError}</p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={updateMyTaskMutation.isPending}
                onClick={() => setPendingTransition(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMyTaskMutation.isPending}>
                {updateMyTaskMutation.isPending ? 'Saving...' : 'Confirm Status'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </main>
  )
}
