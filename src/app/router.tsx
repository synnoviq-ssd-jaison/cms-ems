import { createBrowserRouter, Link } from 'react-router-dom'
import { ApplicationLayout } from '@/components/layout/ApplicationLayout'
import { EmptyState } from '@/components/shared/EmptyState'
import { ProtectedRoute, RoleGuard } from '@/modules/auth'
import { AcceptInvitePage } from '@/modules/auth/pages/AcceptInvitePage'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { ResetPasswordPage } from '@/modules/auth/pages/ResetPasswordPage'
import { DirectorAttendancePage } from '@/modules/attendance'
import { EmailAuditLogsPage } from '@/modules/email-audit'
import { ClientsPage } from '@/modules/crm/pages/ClientsPage'
import { LeadsPage } from '@/modules/crm/pages/LeadsPage'
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage'
import {
  DirectorCommercialSubmissionsPage,
  FinancePage,
  MyCommercialSubmissionsPage,
} from '@/modules/finance'
import {
  EmployeeLeaveHistoryPage,
  LeaveApprovalsPage,
  LeavesPage,
} from '@/modules/leaves'
import { ProjectDetailsPage, ProjectsPage } from '@/modules/projects'
import { ReportsPage } from '@/modules/reports'
import { MyTasksPage, TaskDetailsPage, TasksPage } from '@/modules/tasks'
import { MyTimeLogsPage, TimeLogsManagementPage } from '@/modules/time-logs'
import {
  EmployeeDirectoryPage,
  EmployeeProfilePage,
  UsersPage,
} from '@/modules/users'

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
    element: <ResetPasswordPage />,
  },
  {
    path: '/accept-invite',
    element: <AcceptInvitePage />,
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
            path: 'projects',
            element: <ProjectsPage />,
          },
          {
            path: 'projects/:id',
            element: <ProjectDetailsPage />,
          },
          {
            path: 'my-tasks',
            element: <MyTasksPage />,
          },
          {
            path: 'my-time-logs',
            element: <MyTimeLogsPage />,
          },
          {
            element: (
              <RoleGuard
                allowedRoles={['system_manager', 'dept_lead', 'employee']}
              />
            ),
            children: [
              {
                path: 'my-commercial-submissions',
                element: <MyCommercialSubmissionsPage />,
              },
            ],
          },
          {
            path: 'reports',
            element: <ReportsPage />,
          },
          {
            path: 'tasks/:id',
            element: <TaskDetailsPage />,
          },
          {
            element: <RoleGuard allowedRoles={['director', 'system_manager', 'dept_lead']} />,
            children: [
              {
                path: 'clients',
                element: <ClientsPage />,
              },
              {
                path: 'leads',
                element: <LeadsPage />,
              },
              {
                path: 'tasks',
                element: <TasksPage />,
              },
              {
                path: 'time-logs',
                element: <TimeLogsManagementPage />,
              },
            ],
          },
          {
            path: 'employees',
            element: <EmployeeDirectoryPage />,
          },
          {
            path: 'employees/:employeeId',
            element: <EmployeeProfilePage />,
          },
          {
            path: 'employees/:employeeId/leaves',
            element: <EmployeeLeaveHistoryPage />,
          },
          {
            path: 'leaves',
            element: <LeavesPage />,
          },
          {
            element: (
              <RoleGuard
                allowedRoles={['director', 'system_manager', 'dept_lead']}
              />
            ),
            children: [
              {
                path: 'leave-approvals',
                element: <LeaveApprovalsPage />,
              },
              {
                path: 'director/attendance',
                element: <DirectorAttendancePage />,
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['director']} />,
            children: [
              {
                path: 'director',
                element: <DashboardPage />,
              },
              {
                path: 'director/users',
                element: <UsersPage />,
              },
              {
                path: 'director/commercial-submissions',
                element: <DirectorCommercialSubmissionsPage />,
              },
              {
                path: 'director/email-audit-logs',
                element: <EmailAuditLogsPage />,
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['director']} showPermissionDeclined />,
            children: [
              {
                path: 'director/finance',
                element: <FinancePage />,
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['system_manager']} />,
            children: [
              {
                path: 'system-manager',
                element: <DashboardPage />,
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['dept_lead']} />,
            children: [
              {
                path: 'dept-lead',
                element: <DashboardPage />,
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['employee']} />,
            children: [
              {
                path: 'employee',
                element: <DashboardPage />,
              },
            ],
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
    ],
  },
])
