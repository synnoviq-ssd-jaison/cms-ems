import { useEffect, useState } from 'react'
import { Clock, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import { useActiveTimer, useStopTimerMutation } from '@/modules/time-logs/hooks/useTimeLogs'
import { formatElapsedTime } from '@/modules/time-logs/services/time-logs.service'

export function ActiveTimerBar() {
  const { user } = useAuth()
  const activeTimerQuery = useActiveTimer(user?.id)
  const stopTimerMutation = useStopTimerMutation()
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [stopError, setStopError] = useState<string | null>(null)

  const activeTimer = activeTimerQuery.data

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
      <div className="flex items-center gap-3">
        <Clock className="h-5 w-5 text-emerald-600" />
        <div>
          <p className="text-sm font-medium">Active Timer Running</p>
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
