import type { ReactNode } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/modules/auth/hooks/useAuth'
import type { UserRole } from '@/modules/auth/types/auth.types'
import { getDashboardPathForRole, hasRequiredRole } from '@/modules/auth/utils/role-redirect'

interface RoleGuardProps {
  allowedRoles: readonly UserRole[]
  children?: ReactNode
  redirectTo?: string
}

export function RoleGuard({ allowedRoles, children, redirectTo }: RoleGuardProps) {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return null
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  if (!hasRequiredRole(user.role, allowedRoles)) {
    const fallback = redirectTo ?? getDashboardPathForRole(user.role)
    return <Navigate to={fallback} replace />
  }

  return children ? <>{children}</> : <Outlet />
}
