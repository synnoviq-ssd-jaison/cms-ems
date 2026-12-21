import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateTaskPayload,
  UpdateMyTaskPayload,
  UpdateTaskPayload,
} from '@/modules/tasks/schemas/tasks.schemas'
import {
  archiveTask,
  createTask,
  getTaskById,
  listArchivedTasks,
  listMyTasks,
  listTasks,
  reassignTask,
  restoreTask,
  updateMyTask,
  updateTask,
  type TaskFilters,
} from '@/modules/tasks/services/tasks.service'

const TASKS_QUERY_KEY = ['tasks'] as const

export function useTasks(
  filters: TaskFilters = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...TASKS_QUERY_KEY, filters],
    queryFn: () => listTasks(filters),
    enabled: options?.enabled ?? true,
    refetchInterval: 30_000,
  })
}

export function useArchivedTasks(enabled = true) {
  return useQuery({
    queryKey: [...TASKS_QUERY_KEY, 'archived'],
    queryFn: () => listArchivedTasks(),
    enabled,
  })
}

export function useMyTasks(userId: string | null | undefined) {
  return useQuery({
    queryKey: [...TASKS_QUERY_KEY, 'my', userId],
    queryFn: () => listMyTasks(userId as string),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  })
}

export function useProjectTasks(projectId: string | null | undefined) {
  return useQuery({
    queryKey: [...TASKS_QUERY_KEY, 'project', projectId],
    queryFn: () => listTasks({ projectId: projectId as string }),
    enabled: Boolean(projectId),
    refetchInterval: 30_000,
  })
}

export function useTask(id: string | null | undefined) {
  return useQuery({
    queryKey: [...TASKS_QUERY_KEY, 'detail', id],
    queryFn: () => getTaskById(id as string),
    enabled: Boolean(id),
    refetchInterval: 30_000,
  })
}

export function useCreateTaskMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateTaskPayload) => createTask(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY })
    },
  })
}

export function useUpdateTaskMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTaskPayload }) =>
      updateTask(id, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY })
      void queryClient.invalidateQueries({
        queryKey: [...TASKS_QUERY_KEY, 'detail', variables.id],
      })
    },
  })
}

export function useReassignTaskMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, assigneeId }: { id: string; assigneeId: string }) =>
      reassignTask(id, assigneeId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY })
      void queryClient.invalidateQueries({
        queryKey: [...TASKS_QUERY_KEY, 'detail', variables.id],
      })
    },
  })
}

export function useUpdateMyTaskMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateMyTaskPayload) => updateMyTask(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY })
      void queryClient.invalidateQueries({
        queryKey: [...TASKS_QUERY_KEY, 'detail', variables.task],
      })
    },
  })
}

export function useArchiveTaskMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => archiveTask(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY })
    },
  })
}

export function useRestoreTaskMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => restoreTask(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY })
    },
  })
}
