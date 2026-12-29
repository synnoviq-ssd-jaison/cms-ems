import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  DollarSign,
  FolderKanban,
  Target,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { SummaryCard } from '@/components/shared/SummaryCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { AttendanceTimerWidget } from '@/modules/attendance';
import { formatHoursAsHoursMinutes } from '@/modules/time-logs';
import { EmailFailureBanner } from '@/modules/email-audit';
import {
  getAuthorizedQuickActions,
  getCommercialCardViewState,
  useDashboardData,
} from '../hooks/useDashboardData';

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function DashboardPage() {
  const {
    user,
    role,
    projectsQuery,
    tasksQuery,
    timeLogsQuery,
    capacityQuery,
    crmQuery,
    financeQuery,
    commercialQuery,
    activeTimerQuery,
  } = useDashboardData();

  const quickActions = getAuthorizedQuickActions(role);
  const isDirector = role === 'director';
  const isEmployee = role === 'employee';
  const commercialCardState = getCommercialCardViewState({
    isLoading: commercialQuery.isLoading,
    isError: commercialQuery.isError,
    error: commercialQuery.error,
    data: commercialQuery.data,
  });

  const coreError =
    projectsQuery.error ||
    tasksQuery.error ||
    timeLogsQuery.error ||
    capacityQuery.error ||
    (!isEmployee ? crmQuery.error || commercialQuery.error : null);

  const isLoadingCore =
    projectsQuery.isLoading ||
    tasksQuery.isLoading ||
    timeLogsQuery.isLoading ||
    capacityQuery.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={
          user
            ? `Signed in as ${user.full_name} (${user.role.replace(/_/g, ' ')})`
            : 'Operational overview'
        }
      />

      {isDirector && user?.is_active ? <EmailFailureBanner /> : null}

      {coreError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {coreError instanceof Error
            ? coreError.message
            : 'Unable to load dashboard metrics.'}
        </div>
      ) : null}

      <AttendanceTimerWidget />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Active Projects"
          value={
            isLoadingCore
              ? '...'
              : projectsQuery.isError
                ? 'Error'
                : String(projectsQuery.data?.activeProjects ?? 0)
          }
          subtitle={
            projectsQuery.data
              ? `${projectsQuery.data.overdueProjects} overdue · ${projectsQuery.data.completedProjects} completed`
              : 'Project status'
          }
          icon={<FolderKanban className="h-4 w-4" />}
        />
        <SummaryCard
          title={isEmployee ? 'My Pending Tasks' : 'Pending Tasks'}
          value={
            isLoadingCore
              ? '...'
              : tasksQuery.isError
                ? 'Error'
                : String(tasksQuery.data?.pendingTasks ?? 0)
          }
          subtitle={
            tasksQuery.data
              ? `${tasksQuery.data.overdueTasks} overdue · ${tasksQuery.data.completedTasks} done`
              : 'Task workload'
          }
          icon={<ClipboardList className="h-4 w-4" />}
        />
        <SummaryCard
          title={isEmployee ? 'My Recorded Hours' : 'Recorded Hours'}
          value={
            isLoadingCore
              ? '...'
              : timeLogsQuery.isError
                ? 'Error'
                : formatHoursAsHoursMinutes(timeLogsQuery.data?.totalRecordedHours ?? 0)
          }
          subtitle={
            timeLogsQuery.data
              ? `${formatHoursAsHoursMinutes(timeLogsQuery.data.verifiedHours)} verified`
              : 'Finalized time logs'
          }
          icon={<Clock className="h-4 w-4" />}
        />
        <SummaryCard
          title={isEmployee ? 'My Leave Requests' : 'Pending Leaves'}
          value={
            isLoadingCore
              ? '...'
              : capacityQuery.isError
                ? 'Error'
                : String(capacityQuery.data?.pendingLeaves ?? 0)
          }
          subtitle={
            capacityQuery.data
              ? `${capacityQuery.data.approvedLeaves} approved · ${capacityQuery.data.activeEmployees} active staff`
              : 'Leave & capacity'
          }
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      {!isEmployee && crmQuery.data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            title="Active Clients"
            value={String(crmQuery.data.totalActiveClients)}
            subtitle="Authorized client accounts"
            icon={<Users className="h-4 w-4" />}
          />
          <SummaryCard
            title="Total Leads"
            value={String(crmQuery.data.totalLeads)}
            subtitle={`${crmQuery.data.conversionRate}% conversion rate`}
            icon={<Target className="h-4 w-4" />}
          />
          <SummaryCard
            title="Follow-ups Due"
            value={String(crmQuery.data.dueTodayFollowUps + crmQuery.data.overdueFollowUps)}
            subtitle={`${crmQuery.data.overdueFollowUps} overdue · ${crmQuery.data.dueTodayFollowUps} today`}
            icon={<AlertTriangle className="h-4 w-4" />}
          />
          <SummaryCard
            title="Pending Commercial"
            value={commercialCardState.value}
            subtitle={commercialCardState.subtitle}
            tone={commercialCardState.tone}
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>
      ) : null}

      {!isEmployee && crmQuery.data && commercialCardState.errorMessage ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>
            Pending Commercial could not be loaded: {commercialCardState.errorMessage}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void commercialQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {isDirector ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <DollarSign className="h-4 w-4" />
              Director Financial Overview
            </CardTitle>
            <CardDescription>
              Live contract, invoicing, payment, and cash flow totals.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {financeQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading financial summary...</p>
            ) : financeQuery.isError ? (
              <p className="text-sm text-rose-600">
                {financeQuery.error instanceof Error
                  ? financeQuery.error.message
                  : 'Unable to load financial summary.'}
              </p>
            ) : financeQuery.data ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Contract Value</p>
                  <p className="mt-1 text-lg font-semibold">
                    {formatInr(financeQuery.data.summary.totalContractValue)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Net Payments Received</p>
                  <p className="mt-1 text-lg font-semibold">
                    {formatInr(financeQuery.data.summary.totalReceivedPayments)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Outstanding Payments</p>
                  <p className="mt-1 text-lg font-semibold">
                    {formatInr(financeQuery.data.summary.totalOutstandingPayments)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Overdue Invoices</p>
                  <p className="mt-1 text-lg font-semibold">
                    {financeQuery.data.summary.overdueInvoicesCount}
                  </p>
                </div>
              </div>
            ) : (
              <EmptyState
                title="No financial data"
                description="No authorized financial records found."
              />
            )}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {isDirector ? 'Active Timer' : 'Active Timer & Submissions'}
          </CardTitle>
          <CardDescription>
            {isDirector
              ? 'Your current task timer status.'
              : 'Your running timer status and commercial submissions.'}
          </CardDescription>
        </CardHeader>
        <CardContent className={isDirector ? 'grid gap-4' : 'grid gap-4 sm:grid-cols-2'}>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Active Timer</p>
            <p className="mt-1 text-sm font-medium">
              {activeTimerQuery.isLoading
                ? 'Checking...'
                : activeTimerQuery.data?.started_at
                  ? `Running since ${new Date(activeTimerQuery.data.started_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}`
                  : 'No active timer running'}
            </p>
          </div>
          {!isDirector ? (
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">My Commercial Submissions</p>
              <p
                className={
                  commercialCardState.errorMessage
                    ? 'mt-1 text-sm font-medium text-rose-600'
                    : 'mt-1 text-sm font-medium'
                }
              >
                {commercialCardState.employeeSummaryText}
              </p>
              {commercialCardState.errorMessage ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => void commercialQuery.refetch()}
                >
                  Retry
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Actions</CardTitle>
          <CardDescription>
            Navigate to modules authorized for your role.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {quickActions.map((action) => (
            <Link key={action.to} to={action.to}>
              <Button variant="outline" size="sm" className="inline-flex items-center gap-1.5">
                {action.label}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
