import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/modules/auth'
import { isAttendanceBackendConfigured } from '@/modules/attendance/services/attendance.adapter'
import {
  fetchEmployeeAttendanceSnapshot,
  fetchEmployeeMonthlyCalendar,
  fetchMyAttendanceSession,
  performAuthorizedPause,
  performCheckIn,
  performCheckOut,
  performResumeShift,
  performStartBreak,
} from '@/modules/attendance/services/attendance.service'
import {
  AttendanceModuleError,
  type AttendanceActionResponse,
  type BreakType,
  type GenderCategory,
  type ServerTimeSnapshot,
} from '@/modules/attendance/types/attendance.types'
import {
  canViewEmployeeAttendance,
  getMonotonicNowMs,
  getServerAnchoredNowMs,
} from '@/modules/attendance/utils/attendance.utils'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

export const ATTENDANCE_QUERY_KEYS = {
  all: ['attendance'] as const,
  mySession: (userId: string | null | undefined) =>
    ['attendance', 'self', userId ?? 'anonymous', 'session'] as const,
  employeeSnapshot: (employeeId: string | null | undefined, businessDate?: string) =>
    ['attendance', 'employee', employeeId ?? 'unknown', 'snapshot', businessDate ?? 'today'] as const,
  employeeCalendar: (
    employeeId: string | null | undefined,
    year: number,
    month: number,
  ) =>
    ['attendance', 'employee', employeeId ?? 'unknown', 'calendar', year, month] as const,
} as const

function shouldRetryAttendanceError(failureCount: number, error: unknown): boolean {
  if (error instanceof AttendanceModuleError) {
    if (
      error.code === 'BACKEND_NOT_CONFIGURED' ||
      error.code === 'FORBIDDEN' ||
      error.code === 'VALIDATION_ERROR' ||
      error.code === 'MISSING_GENDER_CATEGORY'
    ) {
      return false
    }
  }
  return failureCount < 1
}

/**
 * Fetches the authenticated employee's live attendance session.
 * Never executes when no active user exists or when the backend adapter is unconfigured.
 */
export function useMyAttendanceSession() {
  const { user } = useAuth()
  const backendConfigured = isAttendanceBackendConfigured()
  const enabled = Boolean(user?.id && user.is_active && backendConfigured)

  const query = useQuery({
    queryKey: ATTENDANCE_QUERY_KEYS.mySession(user?.id),
    queryFn: () => fetchMyAttendanceSession(user),
    enabled,
    retry: shouldRetryAttendanceError,
    refetchInterval: enabled ? 60_000 : false,
    refetchOnWindowFocus: enabled,
    refetchOnReconnect: enabled,
  })

  return {
    ...query,
    data: backendConfigured ? query.data : undefined,
    isBackendConfigured: backendConfigured,
    isUnavailable: !backendConfigured,
  }
}

/**
 * Fetches an employee's attendance snapshot (live status, daily summary, timeline, compliance).
 * Strictly gated by RBAC so unauthorized requests never fire and cached data is never leaked across employees.
 */
export function useEmployeeAttendanceSnapshot(
  employee: Pick<EmployeeRecord, 'id' | 'email' | 'department'> | null | undefined,
  options?: { businessDate?: string; enabled?: boolean },
) {
  const { user } = useAuth()
  const backendConfigured = isAttendanceBackendConfigured()
  const canView = canViewEmployeeAttendance(user, employee)
  const enabled =
    Boolean(employee?.id) &&
    canView &&
    backendConfigured &&
    (options?.enabled ?? true)

  const query = useQuery({
    queryKey: ATTENDANCE_QUERY_KEYS.employeeSnapshot(employee?.id, options?.businessDate),
    queryFn: () => fetchEmployeeAttendanceSnapshot(user, employee, options?.businessDate),
    enabled,
    retry: shouldRetryAttendanceError,
    refetchInterval: enabled ? 60_000 : false,
    refetchOnWindowFocus: enabled,
    refetchOnReconnect: enabled,
  })

  return {
    ...query,
    data: backendConfigured && canView ? query.data : undefined,
    canView,
    isBackendConfigured: backendConfigured,
    isUnavailable: !backendConfigured,
  }
}

/**
 * Fetches monthly attendance calendar records for an employee.
 * Strictly gated by RBAC and adapter availability.
 */
export function useEmployeeMonthlyCalendar(
  employee: Pick<EmployeeRecord, 'id' | 'email' | 'department'> | null | undefined,
  year: number,
  month: number,
  options?: { enabled?: boolean },
) {
  const { user } = useAuth()
  const backendConfigured = isAttendanceBackendConfigured()
  const canView = canViewEmployeeAttendance(user, employee)
  const enabled =
    Boolean(employee?.id) &&
    canView &&
    backendConfigured &&
    (options?.enabled ?? true)

  const query = useQuery({
    queryKey: ATTENDANCE_QUERY_KEYS.employeeCalendar(employee?.id, year, month),
    queryFn: () => fetchEmployeeMonthlyCalendar(user, employee, year, month),
    enabled,
    retry: shouldRetryAttendanceError,
    refetchOnWindowFocus: false,
  })

  return {
    ...query,
    data: backendConfigured && canView ? query.data : undefined,
    canView,
    isBackendConfigured: backendConfigured,
    isUnavailable: !backendConfigured,
  }
}

function reconcileSessionResponse(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string | undefined,
  response: AttendanceActionResponse,
): void {
  if (!userId || response.session.employeeId !== userId) {
    return
  }
  queryClient.setQueryData(ATTENDANCE_QUERY_KEYS.mySession(userId), response.session)
  void queryClient.invalidateQueries({
    queryKey: ['attendance', 'employee', userId],
  })
}

export function useAttendanceCheckInMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => performCheckIn(user),
    retry: false,
    onSuccess: (response) => reconcileSessionResponse(queryClient, user?.id, response),
  })
}

export function useAttendanceStartBreakMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      breakType,
      genderCategory,
    }: {
      breakType: BreakType
      genderCategory?: GenderCategory | null
    }) => performStartBreak(user, breakType, genderCategory),
    retry: false,
    onSuccess: (response) => reconcileSessionResponse(queryClient, user?.id, response),
  })
}

export function useAttendanceAuthorizedPauseMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reason: string) => performAuthorizedPause(user, reason),
    retry: false,
    onSuccess: (response) => reconcileSessionResponse(queryClient, user?.id, response),
  })
}

export function useAttendanceResumeMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => performResumeShift(user),
    retry: false,
    onSuccess: (response) => reconcileSessionResponse(queryClient, user?.id, response),
  })
}

export function useAttendanceCheckOutMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (options?: { confirmEarly?: boolean }) => performCheckOut(user, options),
    retry: false,
    onSuccess: (response) => reconcileSessionResponse(queryClient, user?.id, response),
  })
}

/**
 * Provides a display-only ticking server-anchored clock derived strictly from
 * the backend's ServerTimeSnapshot + client monotonic elapsed delta (performance.now).
 *
 * - Never uses browser wall clock as an authoritative timestamp source.
 * - Cleans up interval timers and event listeners on unmount.
 * - Calls optional `onReconcile` callback on tab visibility restore, window focus, or reconnect.
 */
export function useServerAnchoredClock(
  snapshot: ServerTimeSnapshot | null | undefined,
  options: { active?: boolean; onReconcile?: () => void } = {},
): number | null {
  const active = options.active ?? true
  const onReconcile = options.onReconcile
  const [monotonicNowMs, setMonotonicNowMs] = useState<number>(() => getMonotonicNowMs())

  useEffect(() => {
    if (!snapshot || !active) {
      return
    }

    const intervalId = window.setInterval(() => {
      setMonotonicNowMs(getMonotonicNowMs())
    }, 1000)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setMonotonicNowMs(getMonotonicNowMs())
        onReconcile?.()
      }
    }

    const handleOnlineOrFocus = () => {
      setMonotonicNowMs(getMonotonicNowMs())
      onReconcile?.()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleOnlineOrFocus)
    window.addEventListener('online', handleOnlineOrFocus)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleOnlineOrFocus)
      window.removeEventListener('online', handleOnlineOrFocus)
    }
  }, [snapshot, active, onReconcile])

  const effectiveMonotonicMs = snapshot
    ? Math.max(monotonicNowMs, snapshot.capturedAtMonotonicMs)
    : monotonicNowMs
  return getServerAnchoredNowMs(snapshot, effectiveMonotonicMs)
}
