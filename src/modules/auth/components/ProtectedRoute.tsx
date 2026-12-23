import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/modules/auth/hooks/useAuth'
import { detectAuthRedirectTarget } from '@/modules/auth/utils/auth-redirect'

interface ProtectedRouteProps {
  children?: ReactNode
  redirectTo?: string
}

export function ProtectedRoute({ children, redirectTo = '/login' }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return null
  }

  if (!isAuthenticated) {
    const currentHash = typeof window !== 'undefined' ? window.location.hash : location.hash
    const authTarget = detectAuthRedirectTarget(location.search, currentHash)
    if (authTarget) {
      return <Navigate to={authTarget.destination} replace />
    }
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }

  return children ? <>{children}</> : <Outlet />
}
