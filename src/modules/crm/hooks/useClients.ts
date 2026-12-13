import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  archiveClient,
  createClient,
  listClients,
  restoreClient,
  updateClient,
  type ClientFilters,
} from '@/modules/crm/services/clients.service'
import type { CreateClientInput } from '@/modules/crm/types/crm.types'

const CLIENTS_QUERY_KEY = ['clients'] as const

export function useClients(filters: ClientFilters = {}) {
  return useQuery({
    queryKey: [...CLIENTS_QUERY_KEY, filters],
    queryFn: () => listClients(filters),
  })
}

export function useCreateClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateClientInput) => createClient(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY })
    },
  })
}

export function useUpdateClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CreateClientInput }) =>
      updateClient(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY })
    },
  })
}

export function useArchiveClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => archiveClient(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY })
    },
  })
}

export function useRestoreClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => restoreClient(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY })
    },
  })
}
