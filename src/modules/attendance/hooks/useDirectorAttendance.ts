import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/modules/auth'
import {
  getEmployeeAttendance,
  listTeamAttendance,
} from '@/modules/attendance/services/director-board.service'
import type {
  AttendanceListResponse,
  AttendanceSummaryResponse,
} from '@/modules/attendance/types/director-board.types'
import {
  buildAttendanceScopeKey,
  canAccessTeamAttendanceBoard,
  canViewEmployeeAttendance,
  resolveTeamAttendanceScope,
  type AttendanceTargetEmployee,
} from '@/modules/attendance/utils/attendance.permissions'
import { computeAttendanceSummary } from '@/modules/attendance/utils/director-board.utils'

export const attendanceKeys = {
  all: ['attendance'] as const,
  team: (dateIst: string, viewerId: string, role: string, scopeKey: string) =>
    [...attendanceKeys.all, 'team', dateIst, viewerId, role, scopeKey] as const,
  employee: (
    employeeId: string | null,
    viewerId: string,
    role: string,
    scopeKey: string,
    startDate?: string,
    endDate?: string,
  ) =>
    [
      ...attendanceKeys.all,
      'employee',
      employeeId,
      viewerId,
      role,
      scopeKey,
      startDate ?? 'all',
      endDate ?? 'all',
    ] as const,
}

export const TEAM_ATTENDANCE_REFETCH_INTERVAL_MS = 60_000

/**
 * Tracks `document.visibilityState === 'visible'` reactively so TanStack Query
 * deterministically pauses polling while hidden AND resumes immediately when
 * the browser tab becomes visible again (without duplicate timers).
 */
function useIsDocumentVisible(): boolean {
  const [isVisible, setIsVisible] = useState<boolean>(() =>
    typeof document === 'undefined'
      ? true
      : document.visibilityState === 'visible',
  )

  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }
    const handleVisibilityChange = () => {
      setIsVisible(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return isVisible
}

export interface AttendanceQueryOptions {
  enabled?: boolean
}

export function useTeamAttendance(
  dateIst: string,
  options?: AttendanceQueryOptions,
) {
  const { user, isAuthenticated } = useAuth()
  const isVisible = useIsDocumentVisible()
  const viewerId = user?.id ?? 'anonymous'
  const role = user?.role ?? 'anonymous'
  const scope = useMemo(() => resolveTeamAttendanceScope(user), [user])
  const scopeKey = buildAttendanceScopeKey(scope)
  const authorized =
    isAuthenticated && canAccessTeamAttendanceBoard(user) && scope.mode !== 'none'

  return useQuery({
    queryKey: attendanceKeys.team(dateIst, viewerId, role, scopeKey),
    queryFn: () => listTeamAttendance(dateIst, scope),
    enabled: Boolean(dateIst) && authorized && (options?.enabled ?? true),
    // Confirmed cadence: 60s auto-refresh while the tab is visible; no Realtime.
    refetchInterval:
      authorized && isVisible ? TEAM_ATTENDANCE_REFETCH_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
  })
}

/**
 * Derives KPI summary counts from the same scoped team attendance cache
 * via TanStack Query `select` to prevent duplicate requests and ensure
 * Department Lead KPIs never reflect other departments.
 */
export function useAttendanceSummary(
  dateIst: string,
  options?: AttendanceQueryOptions,
) {
  const { user, isAuthenticated } = useAuth()
  const viewerId = user?.id ?? 'anonymous'
  const role = user?.role ?? 'anonymous'
  const scope = useMemo(() => resolveTeamAttendanceScope(user), [user])
  const scopeKey = buildAttendanceScopeKey(scope)
  const authorized =
    isAuthenticated && canAccessTeamAttendanceBoard(user) && scope.mode !== 'none'

  const selectSummary = useMemo(
    () =>
      (response: AttendanceListResponse): AttendanceSummaryResponse => ({
        summary: computeAttendanceSummary(response.records),
        attendance_date_ist: response.attendance_date_ist,
        data_source: response.data_source,
        is_demo_data: response.is_demo_data,
      }),
    [],
  )

  return useQuery({
    queryKey: attendanceKeys.team(dateIst, viewerId, role, scopeKey),
    queryFn: () => listTeamAttendance(dateIst, scope),
    select: selectSummary,
    enabled: Boolean(dateIst) && authorized && (options?.enabled ?? true),
    // Shares the team query cache; avoids adding a duplicate polling timer.
    refetchInterval: false,
    refetchIntervalInBackground: false,
  })
}

export function useEmployeeAttendance(
  targetEmployee: AttendanceTargetEmployee | null | undefined,
  options?: AttendanceQueryOptions & {
    startDate?: string
    endDate?: string
  },
) {
  const { user, isAuthenticated } = useAuth()
  const viewerId = user?.id ?? 'anonymous'
  const role = user?.role ?? 'anonymous'
  const normalizedTargetId = targetEmployee?.id?.trim() || null
  const scope = useMemo(() => resolveTeamAttendanceScope(user), [user])
  const scopeKey = buildAttendanceScopeKey(scope)
  const isSelf = Boolean(user?.id && normalizedTargetId && user.id === normalizedTargetId)
  const authorized =
    isAuthenticated && canViewEmployeeAttendance(user, targetEmployee)

  return useQuery({
    queryKey: attendanceKeys.employee(
      normalizedTargetId,
      viewerId,
      role,
      isSelf ? 'self' : scopeKey,
      options?.startDate,
      options?.endDate,
    ),
    queryFn: () =>
      getEmployeeAttendance(normalizedTargetId as string, {
        startDate: options?.startDate,
        endDate: options?.endDate,
        scope: isSelf ? { mode: 'all' } : scope,
        viewerId: user?.id ?? null,
      }),
    enabled: Boolean(normalizedTargetId) && authorized && (options?.enabled ?? true),
  })
}
