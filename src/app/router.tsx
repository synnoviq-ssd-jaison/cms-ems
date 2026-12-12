import { createBrowserRouter, Link } from 'react-router-dom'
import { ApplicationLayout } from '@/components/layout/ApplicationLayout'
import { EmptyState } from '@/components/shared/EmptyState'
import { ProtectedRoute, RoleGuard } from '@/modules/auth'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { ClientsPage } from '@/modules/crm/pages/ClientsPage'
import { LeadsPage } from '@/modules/crm/pages/LeadsPage'
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage'
import { UsersPage } from '@/modules/users'
import { EmployeeDirectoryPage } from '@/modules/users/pages/EmployeeDirectoryPage'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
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
        path: '/',
        element: <ApplicationLayout />,
        children: [
          {
            index: true,
            element: <DashboardPage />,
          },
          {
            path: 'clients',
            element: <ClientsPage />,
          },
          {
            path: 'leads',
            element: <LeadsPage />,
          },
          {
            path: 'employees',
            element: <EmployeeDirectoryPage />,
          },
          {
            path: '*',
            element: (
              <EmptyState
                title="Page not found"
                description="The requested route does not exist in this UI module."
                action={
                  <Link
                    to="/"
                    className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Return to Dashboard
                  </Link>
                }
              />
            ),
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={['director']} />,
        children: [
          {
            path: '/director',
            element: <DashboardPage />,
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
            element: <DashboardPage />,
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={['dept_lead']} />,
        children: [
          {
            path: '/dept-lead',
            element: <DashboardPage />,
          },
        ],
      },
      {
        element: <RoleGuard allowedRoles={['employee']} />,
        children: [
          {
            path: '/employee',
            element: <DashboardPage />,
          },
        ],
      },
    ],
  },
])
