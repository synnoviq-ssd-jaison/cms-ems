import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateLeavePayload,
  ReviewLeavePayload,
} from '@/modules/leaves/schemas/leaves.schemas'
import {
  archiveLeaveRequest,
  getLeaveById,
  listLeaves,
  listMyLeaves,
  reviewLeaveWithPolicy,
  submitLeaveWithPolicy,
  type LeaveFilters,
} from '@/modules/leaves/services/leaves.service'

const LEAVES_QUERY_KEY = ['leaves'] as const

export function useLeaves(
  filters: LeaveFilters = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...LEAVES_QUERY_KEY, filters],
    queryFn: () => listLeaves(filters),
    enabled: options?.enabled ?? true,
    refetchInterval: 30_000,
  })
}

export function useMyLeaves(userId: string | null | undefined) {
  return useQuery({
    queryKey: [...LEAVES_QUERY_KEY, 'my', userId],
    queryFn: () => listMyLeaves(userId as string),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  })
}

export function usePendingLeaves() {
  return useLeaves({ status: 'pending' })
}

export function useLeave(id: string | null | undefined) {
  return useQuery({
    queryKey: [...LEAVES_QUERY_KEY, 'detail', id],
    queryFn: () => getLeaveById(id as string),
    enabled: Boolean(id),
  })
}

export function useCreateLeaveMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateLeavePayload) => submitLeaveWithPolicy(userId as string, input),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEAVES_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ['employee-capacity'] })
    },
  })
}

export function useReviewLeaveMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ReviewLeavePayload) => reviewLeaveWithPolicy(input),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEAVES_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ['employee-capacity'] })
    },
  })
}

export function useArchiveLeaveMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => archiveLeaveRequest(id),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEAVES_QUERY_KEY })
    },
  })
}
