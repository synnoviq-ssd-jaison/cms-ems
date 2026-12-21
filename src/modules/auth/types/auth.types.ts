export type UserRole = 'director' | 'system_manager' | 'dept_lead' | 'employee'

export type UserGenderCategory = 'male' | 'female'

export interface UserProfile {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  department: string
  daily_capacity_hrs: number
  /** Optional until backend users.gender_category column is deployed by Jaison. */
  gender_category?: UserGenderCategory | null
  created_at?: string
  updated_at?: string
}

export interface AuthSession {
  userId: string
  email: string
  expiresAt: number
}

export interface AuthState {
  user: UserProfile | null
  session: AuthSession | null
  isAuthenticated: boolean
  isLoading: boolean
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface LoginFormValues {
  email: string
  password: string
}

export interface ForgotPasswordPayload {
  email: string
  redirectTo?: string
}

export interface ResetPasswordPayload {
  password: string
  confirmPassword: string
}

export interface AcceptInvitePayload {
  password: string
  confirmPassword: string
}

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'PROFILE_NOT_FOUND'
  | 'PROFILE_INACTIVE'
  | 'SESSION_EXPIRED'
  | 'RATE_LIMITED'
  | 'PUBLIC_SIGNUP_DISABLED'
  | 'UNAUTHORIZED'
  | 'UNKNOWN_ERROR'

export class AuthModuleError extends Error {
  readonly code: AuthErrorCode
  readonly retryAfterMs?: number

  constructor(code: AuthErrorCode, message: string, retryAfterMs?: number) {
    super(message)
    this.name = 'AuthModuleError'
    this.code = code
    this.retryAfterMs = retryAfterMs
  }
}

export interface MockAuthSubmitResult {
  status: 'integration_pending'
  validatedEmail: string
  message: string
}
