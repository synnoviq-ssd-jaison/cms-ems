import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateMilestonePayload,
  QaSignoffPayload,
  UpdateMilestonePayload,
} from '@/modules/projects/schemas/projects.schemas'
import {
  archiveMilestone,
  createMilestone,
  listProjectMilestones,
  updateMilestone,
  updateMilestoneQa,
} from '@/modules/projects/services/milestones.service'

const MILESTONES_QUERY_KEY = ['milestones'] as const

export function useProjectMilestones(projectId: string | null | undefined) {
  return useQuery({
    queryKey: [...MILESTONES_QUERY_KEY, projectId],
    queryFn: () => listProjectMilestones(projectId as string),
    enabled: Boolean(projectId),
    refetchInterval: 30_000,
  })
}

export function useCreateMilestoneMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateMilestonePayload) => createMilestone(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...MILESTONES_QUERY_KEY, variables.project_id],
      })
    },
  })
}

export function useUpdateMilestoneMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      projectId: _projectId,
      input,
    }: {
      id: string
      projectId: string
      input: UpdateMilestonePayload
    }) => updateMilestone(id, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...MILESTONES_QUERY_KEY, variables.projectId],
      })
    },
  })
}

export function useUpdateMilestoneQaMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      projectId: _projectId,
      input,
    }: {
      id: string
      projectId: string
      input: QaSignoffPayload
    }) => updateMilestoneQa(id, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...MILESTONES_QUERY_KEY, variables.projectId],
      })
    },
  })
}

export function useArchiveMilestoneMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id }: { id: string; projectId: string }) => archiveMilestone(id),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [...MILESTONES_QUERY_KEY, variables.projectId],
      })
    },
  })
}
