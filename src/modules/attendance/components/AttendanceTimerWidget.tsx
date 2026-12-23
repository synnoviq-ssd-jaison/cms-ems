import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Clock,
  Coffee,
  Info,
  LogIn,
  LogOut,
  PauseCircle,
  Play,
  RefreshCw,
  Sunset,
  Utensils,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { LoadingState } from '@/components/shared/LoadingState'
import { useAuth } from '@/modules/auth'
import { ShiftStateBadge } from '@/modules/attendance/components/AttendanceStatusBadge'
import { AuthorizedPauseDialog } from '@/modules/attendance/components/AuthorizedPauseDialog'
import { EarlyCheckoutConfirmDialog } from '@/modules/attendance/components/EarlyCheckoutConfirmDialog'
import { OFFICIAL_ATTENDANCE_SCHEDULE } from '@/modules/attendance/constants/attendance.constants'
import {
  useAttendanceAuthorizedPauseMutation,
  useAttendanceCheckInMutation,
  useAttendanceCheckOutMutation,
  useAttendanceResumeMutation,
  useAttendanceStartBreakMutation,
  useMyAttendanceSession,
  useServerAnchoredClock,
} from '@/modules/attendance/hooks/useAttendance'
import { PENDING_ATTENDANCE_BACKEND_MESSAGE } from '@/modules/attendance/services/attendance.adapter'
import type { BreakType } from '@/modules/attendance/types/attendance.types'
import {
  computeLiveWorkedSeconds,
  formatDurationHms,
  formatKolkataTime,
  formatMinutesAsHoursMinutes,
  getBreakLabel,
  getDailyProgressPercentage,
  getDisplayBreakOverrun,
  getLunchBreakSlotForGender,
  isOnBreakOrPause,
  resolveAttendanceActionControls,
  shouldConfirmEarlyCheckout,
} from '@/modules/attendance/utils/attendance.utils'

export function AttendanceTimerWidget() {
  const { user } = useAuth()
  const sessionQuery = useMyAttendanceSession()
  const session = sessionQuery.data

  const checkInMutation = useAttendanceCheckInMutation()
  const startBreakMutation = useAttendanceStartBreakMutation()
  const pauseMutation = useAttendanceAuthorizedPauseMutation()
  const resumeMutation = useAttendanceResumeMutation()
  const checkOutMutation = useAttendanceCheckOutMutation()

  const [pauseDialogOpen, setPauseDialogOpen] = useState(false)
  const [earlyCheckoutOpen, setEarlyCheckoutOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [pauseServerError, setPauseServerError] = useState<string | null>(null)
  const actionInFlightRef = useRef(false)

  const isMutating =
    checkInMutation.isPending ||
    startBreakMutation.isPending ||
    pauseMutation.isPending ||
    resumeMutation.isPending ||
    checkOutMutation.isPending

  const handleReconcile = useCallback(() => {
    if (sessionQuery.isBackendConfigured) {
      void sessionQuery.refetch()
    }
  }, [sessionQuery])

  const shouldTick = Boolean(
    session && (session.shiftState === 'active' || isOnBreakOrPause(session.shiftState)),
  )
  const serverAnchoredNowMs = useServerAnchoredClock(session?.serverTime, {
    active: shouldTick,
    onReconcile: handleReconcile,
  })

  // Prefer the server session's explicit genderCategory when loaded so stale profile data
  // cannot override a backend-confirmed null.
  const effectiveGender = session
    ? session.genderCategory
    : (user?.gender_category ?? null)
  const lunchSlot = getLunchBreakSlotForGender(effectiveGender)

  const controls = resolveAttendanceActionControls(session, {
    isMutating,
    genderCategoryOverride: effectiveGender,
  })

  const liveWorkedSeconds = session
    ? computeLiveWorkedSeconds(session, serverAnchoredNowMs)
    : 0
  const liveWorkedMinutes = Math.floor(liveWorkedSeconds / 60)
  const targetMinutes =
    session?.targetMinutes ?? OFFICIAL_ATTENDANCE_SCHEDULE.standardDailyTargetMinutes
  const progressPercent = getDailyProgressPercentage(liveWorkedMinutes, targetMinutes)

  const breakOverrun = session
    ? getDisplayBreakOverrun(session.activeBreak, serverAnchoredNowMs)
    : { isOverrun: false, overrunSeconds: 0, elapsedSeconds: 0, source: 'none' as const }

  const earlyCheckoutCheck = session
    ? shouldConfirmEarlyCheckout(session)
    : { requiresConfirmation: false, reason: null }

  const handleCheckIn = async () => {
    if (actionInFlightRef.current || isMutating || !controls.checkInEnabled) return
    actionInFlightRef.current = true
    setActionError(null)
    try {
      await checkInMutation.mutateAsync()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to check in.')
    } finally {
      actionInFlightRef.current = false
    }
  }

  const handleStartBreak = async (breakType: BreakType) => {
    if (actionInFlightRef.current || isMutating) return
    actionInFlightRef.current = true
    setActionError(null)
    try {
      await startBreakMutation.mutateAsync({
        breakType,
        genderCategory: breakType === 'lunch' ? effectiveGender : undefined,
      })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to start break.')
    } finally {
      actionInFlightRef.current = false
    }
  }

  const handleAuthorizedPause = async (reason: string) => {
    if (actionInFlightRef.current || isMutating) return
    actionInFlightRef.current = true
    setPauseServerError(null)
    setActionError(null)
    try {
      await pauseMutation.mutateAsync(reason)
      setPauseDialogOpen(false)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start authorized pause.'
      setPauseServerError(msg)
      setActionError(msg)
    } finally {
      actionInFlightRef.current = false
    }
  }

  const handleResume = async () => {
    if (actionInFlightRef.current || isMutating || !controls.resumeEnabled) return
    actionInFlightRef.current = true
    setActionError(null)
    try {
      await resumeMutation.mutateAsync()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resume shift.')
    } finally {
      actionInFlightRef.current = false
    }
  }

  const executeCheckOut = async (confirmEarly: boolean) => {
    if (actionInFlightRef.current || isMutating) return
    actionInFlightRef.current = true
    setActionError(null)
    try {
      await checkOutMutation.mutateAsync({ confirmEarly })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to check out.')
    } finally {
      actionInFlightRef.current = false
    }
  }

  const handleCheckOutClick = () => {
    if (actionInFlightRef.current || isMutating || !controls.checkOutEnabled) return
    if (earlyCheckoutCheck.requiresConfirmation) {
      setEarlyCheckoutOpen(true)
      return
    }
    void executeCheckOut(false)
  }

  const profileAttendanceLink = user?.id ? `/employees/${user.id}?tab=attendance` : null

  return (
    <Card data-testid="attendance-timer-widget">
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock aria-hidden="true" className="size-4 text-muted-foreground" />
              <span>Attendance &amp; Shift Timer</span>
            </CardTitle>
            {session ? <ShiftStateBadge state={session.shiftState} /> : null}
            {session?.isLateLogin ? (
              <Badge variant="warning">
                Late Login
                {session.lateByMinutes > 0
                  ? ` (+${formatMinutesAsHoursMinutes(session.lateByMinutes)})`
                  : ''}
              </Badge>
            ) : null}
          </div>
          <CardDescription>
            Official schedule: {OFFICIAL_ATTENDANCE_SCHEDULE.checkInLabel} to{' '}
            {OFFICIAL_ATTENDANCE_SCHEDULE.checkOutLabel} · Daily target:{' '}
            {formatMinutesAsHoursMinutes(targetMinutes)} (Mon–Sat)
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profileAttendanceLink ? (
            <Link to={profileAttendanceLink}>
              <Button type="button" variant="outline" size="sm">
                View Attendance Tab
              </Button>
            </Link>
          ) : null}
          {sessionQuery.isBackendConfigured ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Refresh attendance status"
              disabled={sessionQuery.isFetching || isMutating}
              onClick={() => void sessionQuery.refetch()}
            >
              <RefreshCw
                aria-hidden="true"
                className={sessionQuery.isFetching ? 'size-4 animate-spin' : 'size-4'}
              />
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Lunch slot metadata banner (shown across all states) */}
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Utensils aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
              Lunch Break Slot:
            </span>
            {lunchSlot ? (
              <span className="text-muted-foreground">
                {lunchSlot.label} ({effectiveGender === 'male' ? 'Male' : 'Female'})
              </span>
            ) : (
              <span className="text-amber-700 dark:text-amber-300">
                Gender category not set — lunch slot unavailable
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span>Morning: {OFFICIAL_ATTENDANCE_SCHEDULE.morningBreak.label}</span>
            <span>Evening: {OFFICIAL_ATTENDANCE_SCHEDULE.eveningBreak.label}</span>
          </div>
        </div>

        {sessionQuery.isUnavailable ? (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <div className="flex items-start gap-2.5">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">Backend Attendance API Pending</p>
                <p className="leading-relaxed">{PENDING_ATTENDANCE_BACKEND_MESSAGE}</p>
                <p className="text-[11px] opacity-85">
                  Shift actions are disabled until server-authoritative timestamps and attendance
                  endpoints are connected. No mock attendance records are shown in production.
                </p>
              </div>
            </div>
          </div>
        ) : sessionQuery.isLoading ? (
          <LoadingState label="Loading live attendance status..." rows={3} />
        ) : sessionQuery.isError ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive sm:flex-row sm:items-center"
          >
            <span>
              {sessionQuery.error instanceof Error
                ? sessionQuery.error.message
                : 'Unable to load attendance status.'}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void sessionQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : !session ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            No attendance session returned by the server for today.
          </div>
        ) : (
          <>
            {/* Key server-provided timing metrics */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-border p-3">
                <p className="text-[11px] font-medium text-muted-foreground uppercase">
                  Check-In (Server)
                </p>
                <p className="mt-1 text-base font-semibold text-foreground tabular-nums">
                  {formatKolkataTime(session.checkInAt)}
                </p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-[11px] font-medium text-muted-foreground uppercase">
                  Expected Check-Out
                </p>
                <p className="mt-1 text-base font-semibold text-foreground tabular-nums">
                  {session.checkOutAt
                    ? formatKolkataTime(session.checkOutAt)
                    : formatKolkataTime(session.expectedCheckOutAt)}
                </p>
                {session.checkOutAt ? (
                  <p className="text-[11px] text-muted-foreground">Logged out</p>
                ) : null}
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-[11px] font-medium text-muted-foreground uppercase">
                  Active Duration
                </p>
                <p className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">
                  {formatDurationHms(liveWorkedSeconds)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Server-anchored display
                </p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-[11px] font-medium text-muted-foreground uppercase">
                  {session.activeBreak
                    ? getBreakLabel(session.activeBreak.breakType)
                    : 'Total Break Time'}
                </p>
                <p
                  className={
                    breakOverrun.isOverrun
                      ? 'mt-1 font-mono text-base font-semibold text-destructive tabular-nums'
                      : 'mt-1 font-mono text-base font-semibold text-foreground tabular-nums'
                  }
                >
                  {session.activeBreak
                    ? formatDurationHms(breakOverrun.elapsedSeconds)
                    : formatMinutesAsHoursMinutes(session.totalBreakMinutes)}
                </p>
                {session.activeBreak?.reason ? (
                  <p className="truncate text-[11px] text-muted-foreground">
                    Reason: {session.activeBreak.reason}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Break overrun indicator (never auto-resumes) */}
            {session.activeBreak && breakOverrun.isOverrun ? (
              <div className="flex flex-wrap items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    <span role="alert">
                      {getBreakLabel(session.activeBreak.breakType)} overrun detected
                    </span>{' '}
                    <span aria-live="off" className="tabular-nums">
                      (+{formatDurationHms(breakOverrun.overrunSeconds)})
                    </span>
                  </p>
                  <p className="text-[11px] opacity-90">
                    {breakOverrun.source === 'server'
                      ? 'Reported by the server.'
                      : 'Server-anchored display estimate.'}{' '}
                    Official violations remain backend-controlled. Please click Resume / Re-Login
                    explicitly when you return.
                  </p>
                </div>
              </div>
            ) : null}

            {/* Daily progress bar toward 490 minutes */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">
                  Daily Target Progress ({formatMinutesAsHoursMinutes(liveWorkedMinutes)} /{' '}
                  {formatMinutesAsHoursMinutes(targetMinutes)})
                </span>
                <span className="font-medium text-muted-foreground tabular-nums">
                  {progressPercent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Daily worked hours progress"
                aria-valuemin={0}
                aria-valuemax={targetMinutes}
                aria-valuenow={Math.min(targetMinutes, liveWorkedMinutes)}
                className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={
                    progressPercent >= 100
                      ? 'h-full rounded-full bg-emerald-600 transition-all'
                      : 'h-full rounded-full bg-primary transition-all'
                  }
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Live counters use a server timestamp snapshot and monotonic elapsed time for
                presentation only. Half-day threshold: below{' '}
                {formatMinutesAsHoursMinutes(OFFICIAL_ATTENDANCE_SCHEDULE.halfDayThresholdMinutes)}.
              </p>
            </div>

            {actionError ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {actionError}
              </div>
            ) : null}

            {/* Action Controls */}
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Button
                type="button"
                size="sm"
                disabled={!controls.checkInEnabled}
                onClick={handleCheckIn}
              >
                <LogIn aria-hidden="true" className="size-3.5" />
                <span>{checkInMutation.isPending ? 'Checking In...' : 'Check In'}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!controls.morningBreakEnabled}
                onClick={() => void handleStartBreak('morning')}
                title={
                  session.eligibility.morningBreak.reason ??
                  OFFICIAL_ATTENDANCE_SCHEDULE.morningBreak.label
                }
              >
                <Coffee aria-hidden="true" className="size-3.5" />
                <span>Morning Break Out</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!controls.lunchBreakEnabled}
                onClick={() => void handleStartBreak('lunch')}
                title={
                  controls.lunchBreakDisabledReason ??
                  lunchSlot?.label ??
                  'Lunch break'
                }
              >
                <Utensils aria-hidden="true" className="size-3.5" />
                <span>Lunch Break Out</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!controls.eveningBreakEnabled}
                onClick={() => void handleStartBreak('evening')}
                title={
                  session.eligibility.eveningBreak.reason ??
                  OFFICIAL_ATTENDANCE_SCHEDULE.eveningBreak.label
                }
              >
                <Sunset aria-hidden="true" className="size-3.5" />
                <span>Evening Break Out</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!controls.authorizedPauseEnabled}
                onClick={() => {
                  setPauseServerError(null)
                  setPauseDialogOpen(true)
                }}
              >
                <PauseCircle aria-hidden="true" className="size-3.5" />
                <span>Authorized Pause</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!controls.resumeEnabled}
                onClick={handleResume}
              >
                <Play aria-hidden="true" className="size-3.5" />
                <span>
                  {resumeMutation.isPending ? 'Resuming...' : 'Resume / Re-Login'}
                </span>
              </Button>

              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={!controls.checkOutEnabled}
                onClick={handleCheckOutClick}
                className="sm:ml-auto"
              >
                <LogOut aria-hidden="true" className="size-3.5" />
                <span>{checkOutMutation.isPending ? 'Checking Out...' : 'Check Out'}</span>
              </Button>
            </div>

            {controls.lunchBreakDisabledReason && session.shiftState === 'active' ? (
              <p className="text-[11px] text-muted-foreground">
                Lunch Break Out: {controls.lunchBreakDisabledReason}
              </p>
            ) : null}
          </>
        )}
      </CardContent>

      <AuthorizedPauseDialog
        key={pauseDialogOpen ? 'pause-open' : 'pause-closed'}
        open={pauseDialogOpen}
        isSubmitting={pauseMutation.isPending}
        serverError={pauseServerError}
        onOpenChange={setPauseDialogOpen}
        onSubmit={handleAuthorizedPause}
      />

      <EarlyCheckoutConfirmDialog
        open={earlyCheckoutOpen}
        reason={
          earlyCheckoutCheck.reason ??
          'Server indicates this checkout may be earlier than scheduled.'
        }
        onOpenChange={setEarlyCheckoutOpen}
        onConfirm={() => void executeCheckOut(true)}
      />
    </Card>
  )
}
