import { useMutation } from '@tanstack/react-query'
import { useAuth } from '@/modules/auth/hooks/useAuth'
import {
  acceptInvite,
  loginWithEmailPassword,
  requestPasswordReset,
  resetPassword,
} from '@/modules/auth/services/auth.service'
import type {
  AcceptInvitePayload,
  ForgotPasswordPayload,
  LoginCredentials,
  ResetPasswordPayload,
} from '@/modules/auth/types/auth.types'

export function useLoginMutation() {
  const { setAuthenticatedUser } = useAuth()

  return useMutation({
    mutationFn: (credentials: LoginCredentials) => loginWithEmailPassword(credentials),
    onSuccess: (result) => {
      setAuthenticatedUser(result.user, result.session)
    },
  })
}

export function useLogoutMutation() {
  const { signOut } = useAuth()

  return useMutation({
    mutationFn: () => signOut(),
  })
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) => requestPasswordReset(payload),
  })
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: (payload: ResetPasswordPayload) => resetPassword(payload),
  })
}

export function useAcceptInviteMutation() {
  const { setAuthenticatedUser } = useAuth()

  return useMutation({
    mutationFn: (payload: AcceptInvitePayload) => acceptInvite(payload),
    onSuccess: (result) => {
      setAuthenticatedUser(result.user, result.session)
    },
  })
}
