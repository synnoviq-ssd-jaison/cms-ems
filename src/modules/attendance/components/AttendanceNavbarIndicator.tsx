import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import { ShiftStateBadge } from '@/modules/attendance/components/AttendanceStatusBadge'
import { OFFICIAL_ATTENDANCE_SCHEDULE } from '@/modules/attendance/constants/attendance.constants'
import {
  useMyAttendanceSession,
  useServerAnchoredClock,
} from '@/modules/attendance/hooks/useAttendance'
import {
  computeLiveWorkedSeconds,
  formatDurationHms,
  formatKolkataTime,
  getLunchBreakSlotForGender,
  isOnBreakOrPause,
} from '@/modules/attendance/utils/attendance.utils'

export function AttendanceNavbarIndicator() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const sessionQuery = useMyAttendanceSession()
  const session = sessionQuery.data

  const serverAnchoredNowMs = useServerAnchoredClock(session?.serverTime, {
    active:
      open &&
      Boolean(
        session &&
          (session.shiftState === 'active' || isOnBreakOrPause(session.shiftState)),
      ),
  })

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  if (!user) {
    return null
  }

  const effectiveGender = session
    ? session.genderCategory
    : (user.gender_category ?? null)
  const lunchSlot = getLunchBreakSlotForGender(effectiveGender)
  const liveWorkedSeconds = session
    ? computeLiveWorkedSeconds(session, serverAnchoredNowMs)
    : 0

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Attendance status"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="gap-1.5"
      >
        <Clock aria-hidden="true" className="size-4 text-muted-foreground" />
        <span className="hidden text-xs font-medium xl:inline">
          {session ? (
            <ShiftStateBadge state={session.shiftState} className="px-1.5 py-0 text-[11px]" />
          ) : sessionQuery.isUnavailable ? (
            'Attendance'
          ) : sessionQuery.isLoading ? (
            '...'
          ) : (
            'Attendance'
          )}
        </span>
      </Button>

      {open ? (
        <div
          role="dialog"
          aria-label="Attendance quick summary"
          className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-3.5 text-popover-foreground shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <p className="text-xs font-semibold">Attendance Status</p>
            {session ? <ShiftStateBadge state={session.shiftState} /> : null}
          </div>

          <div className="mt-2.5 space-y-2 text-xs">
            {sessionQuery.isUnavailable ? (
              <p className="text-muted-foreground">
                Attendance backend API is pending connection. Live controls activate once
                backend contracts are deployed.
              </p>
            ) : sessionQuery.isLoading ? (
              <p className="text-muted-foreground">Checking live status...</p>
            ) : sessionQuery.isError ? (
              <p className="text-destructive">Unable to load attendance status.</p>
            ) : session ? (
              <dl className="grid grid-cols-2 gap-2">
                <div>
                  <dt className="text-[11px] text-muted-foreground">Check-In</dt>
                  <dd className="font-medium tabular-nums">
                    {formatKolkataTime(session.checkInAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Active Time</dt>
                  <dd className="font-mono font-medium tabular-nums">
                    {formatDurationHms(liveWorkedSeconds)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-muted-foreground">No shift session for today.</p>
            )}

            <div className="rounded-md bg-muted/50 px-2.5 py-1.5 text-[11px] text-muted-foreground">
              <p>
                Shift: {OFFICIAL_ATTENDANCE_SCHEDULE.checkInLabel} –{' '}
                {OFFICIAL_ATTENDANCE_SCHEDULE.checkOutLabel}
              </p>
              <p>
                Lunch:{' '}
                {lunchSlot
                  ? lunchSlot.label
                  : 'Gender category not specified'}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-1.5 border-t border-border pt-2.5">
            <Button
              type="button"
              size="sm"
              className="w-full justify-between"
              onClick={() => {
                setOpen(false)
                navigate('/')
              }}
            >
              <span>Open Shift Timer</span>
              <ExternalLink aria-hidden="true" className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                setOpen(false)
                navigate(`/employees/${user.id}?tab=attendance`)
              }}
            >
              View Attendance Tab
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
