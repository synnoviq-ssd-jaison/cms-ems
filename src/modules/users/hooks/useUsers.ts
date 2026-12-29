import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/modules/auth'
import {
  inviteEmployee,
  listEmployees,
  resendEmployeeInvite,
  setUserRole,
  toggleEmployeeActive,
  updateEmployeeProfile,
  updateEmployeeProfileAndRole,
} from '@/modules/users/services/users.service'
import type {
  EmployeeFilters,
  EmployeeRecord,
  InviteEmployeeInput,
  SetUserRoleInput,
  UpdateEmployeeAndRoleInput,
  UpdateEmployeeInput,
} from '@/modules/users/types/users.types'

const USERS_QUERY_KEY = ['users'] as const

export function useEmployees(filters: EmployeeFilters) {
  const { user } = useAuth()

  return useQuery({
    queryKey: [...USERS_QUERY_KEY, filters],
    queryFn: () => listEmployees(user?.role, filters),
    enabled: user?.role === 'director',
  })
}

export function useInviteEmployeeMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: InviteEmployeeInput) => inviteEmployee(user?.role, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ['employee-directory'] })
      void queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
  })
}

export function useUpdateEmployeeAndRoleMutation() {
  const { user, refreshAuth } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateEmployeeAndRoleInput) =>
      updateEmployeeProfileAndRole(user?.role, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ['employee-directory'] })
      void queryClient.invalidateQueries({ queryKey: ['attendance'] })
      if (variables.id === user?.id) {
        void refreshAuth()
      }
    },
  })
}

export function useUpdateEmployeeMutation() {
  const { user, refreshAuth } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateEmployeeInput) => updateEmployeeProfile(user?.role, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ['employee-directory'] })
      void queryClient.invalidateQueries({ queryKey: ['attendance'] })
      if (variables.id === user?.id) {
        void refreshAuth()
      }
    },
  })
}

export function useSetUserRoleMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: SetUserRoleInput) => setUserRole(user?.role, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY })
    },
  })
}

export function useToggleEmployeeActiveMutation() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ employee, isActive }: { employee: EmployeeRecord; isActive: boolean }) =>
      toggleEmployeeActive(user?.role, employee, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY })
    },
  })
}

export function useResendInviteMutation() {
  const { user } = useAuth()

  return useMutation({
    mutationFn: (email: string) => resendEmployeeInvite(user?.role, email),
    retry: false,
  })
}
