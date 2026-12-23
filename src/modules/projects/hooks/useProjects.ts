import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { emitAuditEvent } from '@/lib/audit-email'
import type {
  ProjectStatus,
  UpdateProjectPayload,
} from '@/modules/projects/schemas/projects.schemas'
import {
  archiveProject,
  getProjectById,
  listArchivedProjects,
  listProjects,
  restoreProject,
  updateProject,
  updateProjectStatus,
  type ProjectFilters,
} from '@/modules/projects/services/projects.service'

const PROJECTS_QUERY_KEY = ['projects'] as const

export function useProjects(filters: ProjectFilters = {}) {
  return useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, filters],
    queryFn: () => listProjects(filters),
    refetchInterval: 30_000,
  })
}

export function useArchivedProjects(enabled = true) {
  return useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, 'archived'],
    queryFn: () => listArchivedProjects(),
    enabled,
  })
}

export function useProject(id: string | null | undefined) {
  return useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, 'detail', id],
    queryFn: () => getProjectById(id as string),
    enabled: Boolean(id),
    refetchInterval: 30_000,
  })
}

export function useUpdateProjectMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<UpdateProjectPayload> }) =>
      updateProject(id, input),
    onSuccess: (_data, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY }),
        queryClient.invalidateQueries({
          queryKey: [...PROJECTS_QUERY_KEY, 'detail', variables.id],
        }),
      ]),
  })
}

export function useUpdateProjectStatusMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProjectStatus }) =>
      updateProjectStatus(id, status),
    onSuccess: (_data, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY }),
        queryClient.invalidateQueries({
          queryKey: [...PROJECTS_QUERY_KEY, 'detail', variables.id],
        }),
      ]),
  })
}

export function useArchiveProjectMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => archiveProject(id),
    onSuccess: (_data, id) => {
      void emitAuditEvent({
        module: 'PROJECTS',
        eventType: 'PROJECT_ARCHIVED',
        subjectContext: id,
        payload: { project_id: id },
      })
      return queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
    },
  })
}

export function useRestoreProjectMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => restoreProject(id),
    onSuccess: (_data, id) => {
      void emitAuditEvent({
        module: 'SYSTEM_AUDIT',
        eventType: 'PROJECT_RESTORED',
        subjectContext: id,
        payload: { project_id: id },
      })
      return queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
    },
  })
}
