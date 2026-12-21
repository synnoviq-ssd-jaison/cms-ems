import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  archiveClient,
  createClient,
  listArchivedClients,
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

export function useArchivedClients(enabled = true) {
  return useQuery({
    queryKey: [...CLIENTS_QUERY_KEY, 'archived'],
    queryFn: () => listArchivedClients(),
    enabled,
  })
}

export function useCreateClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateClientInput) => createClient(input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY }),
  })
}

export function useUpdateClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CreateClientInput }) =>
      updateClient(id, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY }),
  })
}

export function useArchiveClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => archiveClient(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY }),
  })
}

export function useRestoreClientMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => restoreClient(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEY }),
  })
}
