import type { UserRole } from '@/modules/auth'

export interface EmployeeRecord {
  id: string
  email: string
  full_name: string
  role: UserRole
  department: string
  daily_capacity_hrs: number
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface EmployeeFilters {
  search?: string
  department?: string
  status?: 'all' | 'active' | 'inactive'
}

export interface InviteEmployeeInput {
  email: string
  full_name: string
  role: UserRole
  department: string
  daily_capacity_hrs: number
}

export interface UpdateEmployeeInput {
  id: string
  full_name: string
  department: string
  daily_capacity_hrs: number
  is_active: boolean
}

export interface SetUserRoleInput {
  userId: string
  role: UserRole
}

export type UsersErrorCode = 'FORBIDDEN' | 'VALIDATION_ERROR' | 'RPC_ERROR' | 'INVITE_ERROR'

export class UsersModuleError extends Error {
  readonly code: UsersErrorCode

  constructor(code: UsersErrorCode, message: string) {
    super(message)
    this.name = 'UsersModuleError'
    this.code = code
  }
}
