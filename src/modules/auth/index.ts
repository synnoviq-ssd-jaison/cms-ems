export { AuthProvider } from '@/modules/auth/context/AuthContext'
export { useAuth } from '@/modules/auth/hooks/useAuth'
export {
  useAcceptInviteMutation,
  useForgotPasswordMutation,
  useLoginMutation,
  useLogoutMutation,
  useResetPasswordMutation,
} from '@/modules/auth/hooks/useAuthMutations'
export { ProtectedRoute } from '@/modules/auth/components/ProtectedRoute'
export { RoleGuard } from '@/modules/auth/components/RoleGuard'
export {
  acceptInvite,
  fetchUserProfile,
  getCurrentAuthenticatedUser,
  loginWithEmailPassword,
  logout,
  registerPublicUser,
  requestPasswordReset,
  resetPassword,
} from '@/modules/auth/services/auth.service'
export {
  acceptInviteSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from '@/modules/auth/schemas/auth.schemas'
export { getDashboardPathForRole, hasRequiredRole } from '@/modules/auth/utils/role-redirect'
export {
  EIGHT_HOURS_MS,
  clearSessionStart,
  getSessionExpiresAt,
  isSessionExpired,
  recordSessionStart,
} from '@/modules/auth/utils/session-expiry'
export { LoginRateLimiter, loginRateLimiter } from '@/modules/auth/utils/rate-limiter'
export { AuthModuleError } from '@/modules/auth/types/auth.types'
export type {
  AcceptInvitePayload,
  AuthErrorCode,
  AuthSession,
  AuthState,
  ForgotPasswordPayload,
  LoginCredentials,
  ResetPasswordPayload,
  UserGenderCategory,
  UserProfile,
  UserRole,
} from '@/modules/auth/types/auth.types'
