import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Square } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import { useMyTasks } from '@/modules/tasks/hooks/useTasks'
import { useActiveTimer, useStopTimerMutation } from '@/modules/time-logs/hooks/useTimeLogs'
import { formatElapsedTime } from '@/modules/time-logs/services/time-logs.service'
import { formatId, ID_PREFIXES } from '@/utils/formatId'

interface ActiveTimerBarProps {
  taskTitle?: string
}

export function ActiveTimerBar({ taskTitle }: ActiveTimerBarProps) {
  const { user } = useAuth()
  const activeTimerQuery = useActiveTimer(user?.id)
  const myTasksQuery = useMyTasks(taskTitle ? null : user?.id)
  const stopTimerMutation = useStopTimerMutation()
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [stopError, setStopError] = useState<string | null>(null)

  const activeTimer = activeTimerQuery.data

  const resolvedTaskTitle = useMemo(() => {
    if (taskTitle) {
      return taskTitle
    }
    if (!activeTimer) {
      return null
    }
    return (
      myTasksQuery.data?.find((item) => item.id === activeTimer.task_id)?.title ??
      activeTimer.task_id
    )
  }, [taskTitle, activeTimer, myTasksQuery.data])

  useEffect(() => {
    if (!activeTimer?.started_at) {
      return
    }
    const interval = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(interval)
  }, [activeTimer?.started_at])

  if (!activeTimer?.started_at) {
    return null
  }

  const handleStop = async () => {
    setStopError(null)
    try {
      await stopTimerMutation.mutateAsync(activeTimer.id)
    } catch (err) {
      setStopError(err instanceof Error ? err.message : 'Unable to stop timer.')
    }
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
      <div className="flex items-start gap-3">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium">Active Timer Running</p>
            <Badge variant={activeTimer.is_billable ? 'success' : 'outline'}>
              {activeTimer.is_billable ? 'Billable' : 'Non-billable'}
            </Badge>
          </div>
          <p className="text-xs text-foreground">
            Task:{' '}
            <Link
              to={`/tasks/${activeTimer.task_id}`}
              className="font-medium underline"
              title={activeTimer.task_id}
            >
              {resolvedTaskTitle ?? formatId(activeTimer.task_id, ID_PREFIXES.TASK)}
            </Link>
          </p>
          {activeTimer.work_note ? (
            <p className="text-xs text-muted-foreground">Note: {activeTimer.work_note}</p>
          ) : null}
          <p className="font-mono text-xs text-muted-foreground">
            Elapsed: {formatElapsedTime(activeTimer.started_at, nowMs)}
          </p>
          {stopError ? <p className="text-xs text-destructive">{stopError}</p> : null}
        </div>
      </div>

      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={stopTimerMutation.isPending}
        onClick={handleStop}
      >
        <Square className="mr-1.5 h-3.5 w-3.5" />
        {stopTimerMutation.isPending ? 'Stopping...' : 'Stop Timer'}
      </Button>
    </div>
  )
}
