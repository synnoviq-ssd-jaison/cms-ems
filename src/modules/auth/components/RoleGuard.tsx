import type { ReactNode } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/modules/auth/hooks/useAuth'
import type { UserRole } from '@/modules/auth/types/auth.types'
import { getDashboardPathForRole, hasRequiredRole } from '@/modules/auth/utils/role-redirect'

interface RoleGuardProps {
  allowedRoles: readonly UserRole[]
  children?: ReactNode
  redirectTo?: string
  showPermissionDeclined?: boolean
}

export function RoleGuard({
  allowedRoles,
  children,
  redirectTo,
  showPermissionDeclined = false,
}: RoleGuardProps) {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return null
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  if (!hasRequiredRole(user.role, allowedRoles)) {
    if (showPermissionDeclined) {
      return (
        <main className="mx-auto max-w-2xl p-6">
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-destructive"
          >
            <h1 className="text-lg font-semibold">Permission Declined</h1>
            <p className="mt-1 text-sm">
              You do not have permission to view this page. Director access is required.
            </p>
          </div>
        </main>
      )
    }
    const fallback = redirectTo ?? getDashboardPathForRole(user.role)
    return <Navigate to={fallback} replace />
  }

  return children ? <>{children}</> : <Outlet />
}
