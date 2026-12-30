import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth, type UserProfile } from '@/modules/auth'
import { useLeaves } from '@/modules/leaves/hooks/useLeaves'
import { useTasks } from '@/modules/tasks/hooks/useTasks'
import { useTimeLogs } from '@/modules/time-logs/hooks/useTimeLogs'
import {
  calculateEmployeeCapacity,
  getDirectoryEmployeeById,
  listDirectoryEmployees,
  listUserAttributionDirectory,
  type DirectoryFilters,
} from '@/modules/users/services/employee-capacity.service'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import { resolveEffectiveDailyCapacityHours } from '@/modules/users/utils/employee-directory'
import { canViewEmployeeLeaveDetails } from '@/modules/users/utils/employee-profile'

const DIRECTORY_QUERY_KEY = ['employee-directory'] as const

export function resolveEmployeeCapacityQueryAccess(
  viewer: Pick<UserProfile, 'id' | 'role' | 'email' | 'department'> | null | undefined,
  employee: Pick<EmployeeRecord, 'id' | 'email' | 'department'> | null | undefined,
): {
  canFetchTasks: boolean
  canFetchLeaves: boolean
  canFetchTimeLogs: boolean
} {
  if (!employee) {
    return {
      canFetchTasks: false,
      canFetchLeaves: false,
      canFetchTimeLogs: false,
    }
  }
  const canViewSensitive = canViewEmployeeLeaveDetails(viewer, employee)
  return {
    canFetchTasks: true,
    canFetchLeaves: canViewSensitive,
    canFetchTimeLogs: canViewSensitive,
  }
}

export function useUserAttributionDirectory(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...DIRECTORY_QUERY_KEY, 'attribution'],
    queryFn: () => listUserAttributionDirectory(),
    enabled: options?.enabled ?? true,
    refetchInterval: 60_000,
  })
}

export function useDirectoryEmployees(
  filters: DirectoryFilters = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...DIRECTORY_QUERY_KEY, filters],
    queryFn: () => listDirectoryEmployees(filters),
    enabled: options?.enabled ?? true,
    refetchInterval: 30_000,
  })
}

export function useDirectoryEmployee(id: string | null | undefined) {
  return useQuery({
    queryKey: [...DIRECTORY_QUERY_KEY, 'detail', id],
    queryFn: () => getDirectoryEmployeeById(id as string),
    enabled: Boolean(id),
    refetchInterval: 30_000,
  })
}

export function useEmployeeCapacity(params: {
  employeeId: string | null | undefined
  workingDays: number
  rangeStart: string
  rangeEnd: string
}) {
  const { user } = useAuth()
  const employeeQuery = useDirectoryEmployee(params.employeeId)
  const access = useMemo(
    () => resolveEmployeeCapacityQueryAccess(user, employeeQuery.data),
    [user, employeeQuery.data],
  )

  const leavesQuery = useLeaves(
    {
      userId: params.employeeId ?? undefined,
      fromDate: params.rangeStart,
      toDate: params.rangeEnd,
    },
    { enabled: Boolean(params.employeeId) && access.canFetchLeaves },
  )
  const tasksQuery = useTasks(
    {
      assigneeId: params.employeeId ?? undefined,
    },
    { enabled: Boolean(params.employeeId) && access.canFetchTasks },
  )
  const logsQuery = useTimeLogs(
    {
      userId: params.employeeId ?? undefined,
      fromDate: params.rangeStart,
      toDate: params.rangeEnd,
    },
    { enabled: Boolean(params.employeeId) && access.canFetchTimeLogs },
  )

  const capacity = useMemo(() => {
    if (!employeeQuery.data) {
      return null
    }
    return calculateEmployeeCapacity({
      dailyCapacityHrs: resolveEffectiveDailyCapacityHours(employeeQuery.data.daily_capacity_hrs),
      isActive: employeeQuery.data.is_active,
      leaves: access.canFetchLeaves ? (leavesQuery.data ?? []) : [],
      tasks: access.canFetchTasks ? (tasksQuery.data ?? []) : [],
      timeLogs: access.canFetchTimeLogs ? (logsQuery.data ?? []) : [],
      workingDays: params.workingDays,
      rangeStart: params.rangeStart,
      rangeEnd: params.rangeEnd,
    })
  }, [
    employeeQuery.data,
    access.canFetchLeaves,
    access.canFetchTasks,
    access.canFetchTimeLogs,
    leavesQuery.data,
    tasksQuery.data,
    logsQuery.data,
    params.workingDays,
    params.rangeStart,
    params.rangeEnd,
  ])

  return {
    capacity,
    canViewLeaveDetails: access.canFetchLeaves,
    isLoading:
      employeeQuery.isLoading ||
      (access.canFetchTasks && tasksQuery.isLoading) ||
      (access.canFetchLeaves && leavesQuery.isLoading) ||
      (access.canFetchTimeLogs && logsQuery.isLoading),
    isError:
      employeeQuery.isError ||
      (access.canFetchTasks && tasksQuery.isError) ||
      (access.canFetchLeaves && leavesQuery.isError) ||
      (access.canFetchTimeLogs && logsQuery.isError),
  }
}
