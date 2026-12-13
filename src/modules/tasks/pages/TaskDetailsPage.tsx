import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useTask } from '@/modules/tasks/hooks/useTasks'
import { ActiveTimerBar } from '@/modules/time-logs'

export function TaskDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const taskQuery = useTask(id)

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
        <Link to="/tasks" className="inline-flex items-center gap-1 text-sm underline">
          <ArrowLeft className="h-4 w-4" />
          Back to Tasks
        </Link>
      </main>
    )
  }

  const task = taskQuery.data

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="space-y-1">
        <Link
          to="/tasks"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Tasks
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{task.title}</h1>
      </div>

      <ActiveTimerBar />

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
          <p className="text-xs text-muted-foreground">Due Date</p>
          <p className="text-sm font-medium">{task.due_date}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Estimated Hours</p>
          <p className="text-sm font-medium">{task.est_hours}h</p>
        </div>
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
    </main>
  )
}
