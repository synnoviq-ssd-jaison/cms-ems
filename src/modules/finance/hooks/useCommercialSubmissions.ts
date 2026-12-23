import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { emitAuditEvent } from '@/lib/audit-email'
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
    onSuccess: (created, variables) => {
      void queryClient.invalidateQueries({ queryKey: COMMERCIAL_KEY })
      void emitAuditEvent({
        module: 'FINANCE',
        eventType: 'COMMERCIAL_SUBMITTED',
        subjectContext: variables.title || created.id,
        payload: {
          submission_id: created.id,
          project_id: variables.project_id ?? null,
        },
      })
    },
  })
}

export function useReviewCommercialSubmissionMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ReviewCommercialPayload) => reviewCommercialSubmission(input),
    retry: false,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: COMMERCIAL_KEY })
      void emitAuditEvent({
        module: 'FINANCE',
        eventType: 'COMMERCIAL_REVIEWED',
        subjectContext: variables.submission,
        payload: {
          submission_id: variables.submission,
          decision: variables.decision,
          amount: variables.amount,
          project: variables.project ?? null,
        },
      })
    },
  })
}
