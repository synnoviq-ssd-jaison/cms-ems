import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import { useMyTasks, useUpdateMyTaskMutation } from '@/modules/tasks/hooks/useTasks'
import type { TaskStatus } from '@/modules/tasks/schemas/tasks.schemas'
import {
  ActiveTimerBar,
  canStartTimerForTask,
  useActiveTimer,
  useStartTimerMutation,
} from '@/modules/time-logs'

export function MyTasksPage() {
  const { user } = useAuth()
  const myTasksQuery = useMyTasks(user?.id)
  const activeTimerQuery = useActiveTimer(user?.id)
  const startTimerMutation = useStartTimerMutation(user?.id)
  const updateMyTaskMutation = useUpdateMyTaskMutation()
  const [actionError, setActionError] = useState<string | null>(null)

  const tasks = myTasksQuery.data ?? []
  const hasActiveTimer = Boolean(activeTimerQuery.data)

  const handleStatusChange = async (taskId: string, nextStatus: TaskStatus) => {
    setActionError(null)
    try {
      await updateMyTaskMutation.mutateAsync({
        task: taskId,
        next_status: nextStatus,
        note: '',
        proof: '',
      })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update task status.')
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
                <p className="text-xs text-muted-foreground">DoD: {task.dod_criteria}</p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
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
                  value={task.status}
                  disabled={updateMyTaskMutation.isPending}
                  onChange={(e) => void handleStatusChange(task.id, e.target.value as TaskStatus)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm capitalize"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="blocked">Blocked</option>
                  <option value="review">Review</option>
                  <option value="done">Done</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  )
}
