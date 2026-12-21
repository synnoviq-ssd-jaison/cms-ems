import {
  AlertTriangle,
  Coffee,
  LogIn,
  LogOut,
  PauseCircle,
  Play,
  Sunset,
  Utensils,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/shared/EmptyState'
import { ATTENDANCE_EVENT_LABELS } from '@/modules/attendance/constants/attendance.constants'
import type {
  AttendanceEvent,
  AttendanceEventType,
} from '@/modules/attendance/types/attendance.types'
import {
  formatKolkataTimeWithSeconds,
  formatMinutesAsHoursMinutes,
} from '@/modules/attendance/utils/attendance.utils'

function EventIcon({ eventType }: { eventType: AttendanceEventType }) {
  switch (eventType) {
    case 'login':
      return <LogIn aria-hidden="true" className="size-3.5 text-emerald-600" />
    case 'morning_break_out':
    case 'morning_break_in':
      return <Coffee aria-hidden="true" className="size-3.5 text-sky-600" />
    case 'lunch_break_out':
    case 'lunch_break_in':
      return <Utensils aria-hidden="true" className="size-3.5 text-sky-600" />
    case 'evening_break_out':
    case 'evening_break_in':
      return <Sunset aria-hidden="true" className="size-3.5 text-sky-600" />
    case 'authorized_pause':
      return <PauseCircle aria-hidden="true" className="size-3.5 text-amber-600" />
    case 'resume':
      return <Play aria-hidden="true" className="size-3.5 text-emerald-600" />
    case 'logout':
      return <LogOut aria-hidden="true" className="size-3.5 text-muted-foreground" />
  }
}

export interface AttendanceTimelineProps {
  events: readonly AttendanceEvent[]
}

export function AttendanceTimeline({ events }: AttendanceTimelineProps) {
  if (events.length === 0) {
    return (
      <EmptyState
        title="No attendance events"
        description="No server-recorded shift or break events exist for this date."
      />
    )
  }

  // Sort chronologically by server timestamp (ascending) without mutating input array.
  const orderedEvents = [...events].sort(
    (a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt),
  )

  return (
    <ol className="space-y-2.5" aria-label="Daily attendance timeline">
      {orderedEvents.map((event) => (
        <li
          key={event.id}
          className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted/40">
              <EventIcon eventType={event.eventType} />
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {ATTENDANCE_EVENT_LABELS[event.eventType]}
                </span>
                {event.metadata?.isLate ? (
                  <Badge variant="warning">Late</Badge>
                ) : null}
                {event.metadata?.isOverrun ? (
                  <Badge variant="destructive" className="gap-1">
                    <AlertTriangle aria-hidden="true" className="size-3" />
                    Overrun
                    {event.metadata.overrunMinutes
                      ? ` (+${formatMinutesAsHoursMinutes(event.metadata.overrunMinutes)})`
                      : ''}
                  </Badge>
                ) : null}
                {event.metadata?.earlyCheckout ? (
                  <Badge variant="warning">Early Checkout</Badge>
                ) : null}
              </div>
              {event.eventType === 'authorized_pause' && event.reason ? (
                <p className="text-xs text-muted-foreground">
                  Reason: <span className="text-foreground">{event.reason}</span>
                </p>
              ) : event.reason ? (
                <p className="text-xs text-muted-foreground">{event.reason}</p>
              ) : null}
            </div>
          </div>

          <time
            dateTime={event.occurredAt}
            className="shrink-0 pl-9 font-mono text-xs text-muted-foreground tabular-nums sm:pl-0"
          >
            {formatKolkataTimeWithSeconds(event.occurredAt)} IST
          </time>
        </li>
      ))}
    </ol>
  )
}
