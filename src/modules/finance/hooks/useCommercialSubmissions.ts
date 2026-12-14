import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateCommercialSubmissionPayload,
  ReviewCommercialPayload,
} from '@/modules/finance/schemas/commercial-submissions.schemas'
import {
  createCommercialSubmission,
  getCommercialSubmissionById,
  listDirectorSubmissions,
  listMyCommercialSubmissions,
  reviewCommercialSubmission,
} from '@/modules/finance/services/commercial-submissions.service'

const COMMERCIAL_KEY = ['commercial-submissions'] as const

export function useMyCommercialSubmissions(userId: string | null | undefined) {
  return useQuery({
    queryKey: [...COMMERCIAL_KEY, 'my', userId],
    queryFn: () => listMyCommercialSubmissions(userId as string),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  })
}

export function useCommercialSubmission(id: string | null | undefined) {
  return useQuery({
    queryKey: [...COMMERCIAL_KEY, 'detail', id],
    queryFn: () => getCommercialSubmissionById(id as string),
    enabled: Boolean(id),
  })
}

export function useDirectorSubmissions(enabled: boolean = true) {
  return useQuery({
    queryKey: [...COMMERCIAL_KEY, 'director'],
    queryFn: listDirectorSubmissions,
    enabled,
    refetchInterval: 30_000,
  })
}

export function useCreateCommercialSubmissionMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateCommercialSubmissionPayload) =>
      createCommercialSubmission(userId as string, input),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: COMMERCIAL_KEY })
    },
  })
}

export function useReviewCommercialSubmissionMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ReviewCommercialPayload) => reviewCommercialSubmission(input),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: COMMERCIAL_KEY })
    },
  })
}
