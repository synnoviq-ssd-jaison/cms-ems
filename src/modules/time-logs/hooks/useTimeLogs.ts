import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { emitAuditEvent } from '@/lib/audit-email'
import type { StartTimerPayload } from '@/modules/time-logs/schemas/time-logs.schemas'
import {
  calculateWorkingHourSummary,
  getActiveTimer,
  listTimeLogs,
  startTimer,
  stopTimer,
  verifyTimeLog,
  type TimeLogFilters,
} from '@/modules/time-logs/services/time-logs.service'

const TIME_LOGS_QUERY_KEY = ['time-logs'] as const

export function useTimeLogs(
  filters: TimeLogFilters = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...TIME_LOGS_QUERY_KEY, filters],
    queryFn: () => listTimeLogs(filters),
    enabled: options?.enabled ?? true,
    refetchInterval: 30_000,
  })
}

export function useMyTimeLogs(
  userId: string | null | undefined,
  filters: Omit<TimeLogFilters, 'userId'> = {},
) {
  const query = useQuery({
    queryKey: [...TIME_LOGS_QUERY_KEY, 'my', userId, filters],
    queryFn: () => listTimeLogs({ ...filters, userId: userId as string }),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  })

  const summary = useMemo(
    () => calculateWorkingHourSummary(query.data ?? []),
    [query.data],
  )

  return {
    ...query,
    summary,
  }
}

export function useActiveTimer(userId: string | null | undefined) {
  return useQuery({
    queryKey: [...TIME_LOGS_QUERY_KEY, 'active', userId],
    queryFn: () => getActiveTimer(userId as string),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  })
}

export function useStartTimerMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: StartTimerPayload) => startTimer(userId as string, input),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TIME_LOGS_QUERY_KEY })
    },
  })
}

export function useStopTimerMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (logId: string) => stopTimer(logId),
    retry: false,
    onSuccess: (_data, logId) => {
      void queryClient.invalidateQueries({ queryKey: TIME_LOGS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ['tasks'] })
      void emitAuditEvent({
        module: 'TIME_LOGS',
        eventType: 'TIME_LOG_SUBMITTED',
        subjectContext: logId,
        payload: { time_log_id: logId },
      })
    },
  })
}

export function useVerifyTimeLogMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (logId: string) => verifyTimeLog(logId),
    retry: false,
    onSuccess: (_data, logId) => {
      void queryClient.invalidateQueries({ queryKey: TIME_LOGS_QUERY_KEY })
      void emitAuditEvent({
        module: 'TIME_LOGS',
        eventType: 'TIME_LOG_REVIEWED',
        subjectContext: logId,
        payload: { time_log_id: logId },
      })
    },
  })
}
