import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLeaves } from '@/modules/leaves/hooks/useLeaves'
import { useTasks } from '@/modules/tasks/hooks/useTasks'
import { useTimeLogs } from '@/modules/time-logs/hooks/useTimeLogs'
import {
  calculateEmployeeCapacity,
  getDirectoryEmployeeById,
  listDirectoryEmployees,
  type DirectoryFilters,
} from '@/modules/users/services/employee-capacity.service'

const DIRECTORY_QUERY_KEY = ['employee-directory'] as const

export function useDirectoryEmployees(filters: DirectoryFilters = {}) {
  return useQuery({
    queryKey: [...DIRECTORY_QUERY_KEY, filters],
    queryFn: () => listDirectoryEmployees(filters),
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
  const employeeQuery = useDirectoryEmployee(params.employeeId)
  const leavesQuery = useLeaves({
    userId: params.employeeId ?? undefined,
    fromDate: params.rangeStart,
    toDate: params.rangeEnd,
  })
  const tasksQuery = useTasks({
    assigneeId: params.employeeId ?? undefined,
  })
  const logsQuery = useTimeLogs({
    userId: params.employeeId ?? undefined,
    fromDate: params.rangeStart,
    toDate: params.rangeEnd,
  })

  const capacity = useMemo(() => {
    if (!employeeQuery.data) {
      return null
    }
    return calculateEmployeeCapacity({
      dailyCapacityHrs: employeeQuery.data.daily_capacity_hrs,
      isActive: employeeQuery.data.is_active,
      leaves: leavesQuery.data ?? [],
      tasks: tasksQuery.data ?? [],
      timeLogs: logsQuery.data ?? [],
      workingDays: params.workingDays,
      rangeStart: params.rangeStart,
      rangeEnd: params.rangeEnd,
    })
  }, [
    employeeQuery.data,
    leavesQuery.data,
    tasksQuery.data,
    logsQuery.data,
    params.workingDays,
    params.rangeStart,
    params.rangeEnd,
  ])

  return {
    capacity,
    isLoading:
      employeeQuery.isLoading ||
      leavesQuery.isLoading ||
      tasksQuery.isLoading ||
      logsQuery.isLoading,
    isError:
      employeeQuery.isError ||
      leavesQuery.isError ||
      tasksQuery.isError ||
      logsQuery.isError,
  }
}
