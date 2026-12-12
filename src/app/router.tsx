import { createBrowserRouter, Link } from 'react-router-dom'
import { ApplicationLayout } from '@/components/layout/ApplicationLayout'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage'
import { ClientsPage } from '@/modules/crm/pages/ClientsPage'
import { LeadsPage } from '@/modules/crm/pages/LeadsPage'
import { EmployeeDirectoryPage } from '@/modules/users/pages/EmployeeDirectoryPage'
import { EmptyState } from '@/components/shared/EmptyState'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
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
])
