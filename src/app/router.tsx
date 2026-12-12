import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ProtectedRoute, RoleGuard, useAuth } from '@/modules/auth'
import { UsersPage } from '@/modules/users'

function RootRedirect() {
  const { isAuthenticated, isLoading, getDashboardPath } = useAuth()
  if (isLoading) {
    return null
  }
  return <Navigate to={isAuthenticated ? getDashboardPath() : '/login'} replace />
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRedirect />,
  },
  {
    path: '/login',
    element: (
      <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div data-testid="login-page" className="text-sm text-muted-foreground">
          Login page placeholder
        </div>
      </main>
    ),
  },
  {
    path: '/forgot-password',
    element: (
      <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div data-testid="forgot-password-page" className="text-sm text-muted-foreground">
          Forgot password page placeholder
        </div>
      </main>
    ),
  },
  {
    path: '/reset-password',
    element: (
      <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div data-testid="reset-password-page" className="text-sm text-muted-foreground">
          Reset password page placeholder
        </div>
      </main>
    ),
  },
  {
    path: '/accept-invite',
    element: (
      <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div data-testid="accept-invite-page" className="text-sm text-muted-foreground">
          Accept invite page placeholder
        </div>
      </main>
    ),
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <RoleGuard allowedRoles={['director']} />,
        children: [
          {
            path: '/director',
            element: <div data-testid="director-dashboard" />,
          },
          {
            path: '/director/users',
            element: <UsersPage />,
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={['system_manager']} />,
        children: [
          {
            path: '/system-manager',
            element: <div data-testid="system-manager-dashboard" />,
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={['dept_lead']} />,
        children: [
          {
            path: '/dept-lead',
            element: <div data-testid="dept-lead-dashboard" />,
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={['employee']} />,
        children: [
          {
            path: '/employee',
            element: <div data-testid="employee-dashboard" />,
          },
        ],
      },
    ],
  },
])
