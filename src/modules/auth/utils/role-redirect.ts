import type { UserRole } from '@/modules/auth/types/auth.types'

const ROLE_DASHBOARD_MAP: Record<UserRole, string> = {
  director: '/director',
  system_manager: '/system-manager',
  dept_lead: '/dept-lead',
  employee: '/employee',
}

export function getDashboardPathForRole(role: UserRole): string {
  return ROLE_DASHBOARD_MAP[role]
}

export function hasRequiredRole(userRole: UserRole, allowedRoles?: readonly UserRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) {
    return true
  }
  return allowedRoles.includes(userRole)
}
