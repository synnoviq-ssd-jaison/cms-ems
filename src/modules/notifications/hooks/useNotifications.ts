import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/modules/auth'
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/modules/notifications/services/notifications.service'

export const notificationsKeys = {
  all: ['notifications'] as const,
  list: (userId: string | null) => [...notificationsKeys.all, userId] as const,
}

export function useMyNotifications() {
  const { user, isAuthenticated } = useAuth()
  const userId = user?.id ?? null

  return useQuery({
    queryKey: notificationsKeys.list(userId),
    queryFn: () => listMyNotifications(30),
    enabled: Boolean(isAuthenticated && userId && user?.is_active),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  })
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsKeys.all })
    },
  })
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsKeys.all })
    },
  })
}
