import { useMemo, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { formatShortCode } from '@/lib/business-codes';
import type { AttributionUser } from '@/lib/user-attribution';
import { useAuth } from '@/modules/auth';
import { formatHoursAsHoursMinutes } from '@/modules/time-logs';
import { useTasks } from '@/modules/tasks/hooks/useTasks';
import { useUserAttributionDirectory } from '@/modules/users/hooks/useEmployeeDirectory';
import {
  useCapacityLeaveReport,
  useCommercialReport,
  useCrmReport,
  useFinanceReport,
  useProjectReport,
  useTaskReport,
  useTimeLogReport,
} from '../hooks/useReports';
import {
  reportFiltersSchema,
  type DatePreset,
  type ReportCategory,
  type ReportFilters,
} from '../schemas/reports.schemas';
import {
  getAuthorizedReportCategories,
  type DistributionItem,
} from '../services/reports.service';
import {
  buildCapacityLeaveCsvRows,
  buildCrmCsvRows,
  buildCsvContent,
  buildTaskCsvRows,
  buildTimeLogCsvRows,
  formatMinutesAsHoursMinutes,
} from '../utils/reports.utils';

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  crm: 'CRM',
  projects: 'Projects',
  tasks: 'Tasks',
  'time-logs': 'Time Logs',
  'capacity-leaves': 'Capacity & Leaves',
  finance: 'Finance (Director)',
  commercial: 'Commercial',
};

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function KpiCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function DistributionList({ title, items }: { title: string; items: DistributionItem[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">No distribution data available.</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium capitalize text-slate-700">{item.label.replace(/_/g, ' ')}</span>
                <span className="text-slate-600">
                  {item.count} ({item.percentage}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-slate-900"
                  style={{ width: `${Math.min(100, item.percentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReportsPage() {
  const { user } = useAuth();
  const role = user?.role ?? null;
  const userId = user?.id ?? null;

  const authorizedCategories = useMemo(
    () => getAuthorizedReportCategories(role),
    [role],
  );

  const [selectedCategory, setSelectedCategory] = useState<ReportCategory>(
    authorizedCategories[0] ?? 'projects',
  );
  const activeCategory = authorizedCategories.includes(selectedCategory)
    ? selectedCategory
    : (authorizedCategories[0] ?? 'projects');

  const [preset, setPreset] = useState<DatePreset>('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  const filtersValidation = useMemo(
    () =>
      reportFiltersSchema.safeParse({
        preset,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        status: statusFilter || undefined,
        department: departmentFilter || undefined,
      }),
    [preset, startDate, endDate, statusFilter, departmentFilter],
  );

  const filters: ReportFilters = useMemo(
    () =>
      filtersValidation.success
        ? filtersValidation.data
        : { preset: 'month' },
    [filtersValidation],
  );

  const crmQuery = useCrmReport(userId, role, filters, activeCategory);
  const projectsQuery = useProjectReport(userId, role, filters, activeCategory);
  const tasksQuery = useTaskReport(userId, role, filters, activeCategory);
  const timeLogsQuery = useTimeLogReport(userId, role, filters, activeCategory);
  const capacityQuery = useCapacityLeaveReport(userId, role, filters, activeCategory);
  const financeQuery = useFinanceReport(userId, role, activeCategory);
  const commercialQuery = useCommercialReport(userId, role, filters, activeCategory);
  const directoryQuery = useUserAttributionDirectory({
    enabled: Boolean(
      userId &&
        (activeCategory === 'crm' ||
          activeCategory === 'tasks' ||
          activeCategory === 'time-logs' ||
          activeCategory === 'capacity-leaves'),
    ),
  });
  const lookupTasksQuery = useTasks(
    {},
    { enabled: Boolean(userId && activeCategory === 'time-logs') },
  );

  const employeesById = useMemo(() => {
    const map = new Map<string, AttributionUser & { full_name: string; department?: string }>();
    for (const emp of capacityQuery.data?.employees ?? []) {
      map.set(emp.id, emp);
    }
    for (const emp of directoryQuery.data ?? []) {
      map.set(emp.id, emp);
    }
    return map;
  }, [capacityQuery.data?.employees, directoryQuery.data]);

  const tasksById = useMemo(() => {
    const map = new Map<string, { title: string }>();
    for (const task of lookupTasksQuery.data ?? []) {
      map.set(task.id, { title: task.title });
    }
    return map;
  }, [lookupTasksQuery.data]);

  const activeQuery =
    activeCategory === 'crm'
      ? crmQuery
      : activeCategory === 'projects'
        ? projectsQuery
        : activeCategory === 'tasks'
          ? tasksQuery
          : activeCategory === 'time-logs'
            ? timeLogsQuery
            : activeCategory === 'capacity-leaves'
              ? capacityQuery
              : activeCategory === 'finance'
                ? financeQuery
                : commercialQuery;

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: Array<Array<string | number | boolean | null>> = [];

    if (activeCategory === 'crm' && crmQuery.data) {
      headers = [
        'Code',
        'Prospect',
        'Stage',
        'Source',
        'Follow-up Date',
        'Created At',
        'Assigned By Name',
        'Assigned By Employee ID',
        'Assigned By Position',
        'Assigned To Name',
        'Assigned To Employee ID',
        'Assigned To Position',
      ];
      rows = buildCrmCsvRows(crmQuery.data.leads, employeesById);
    } else if (activeCategory === 'projects' && projectsQuery.data) {
      headers = ['Code', 'Name', 'Status', 'Start Date', 'Target End'];
      rows = projectsQuery.data.projects.map((p) => [
        formatShortCode('PRJ', p.id),
        p.name,
        p.status,
        p.start_date ?? '',
        p.target_end ?? '',
      ]);
    } else if (activeCategory === 'tasks' && tasksQuery.data) {
      headers = [
        'Code',
        'Title',
        'Status',
        'Priority',
        'Due Date',
        'Est Hours',
        'Assigned By Name',
        'Assigned By Employee ID',
        'Assigned By Position',
        'Assigned To Name',
        'Assigned To Employee ID',
        'Assigned To Position',
      ];
      rows = buildTaskCsvRows(tasksQuery.data.tasks, employeesById);
    } else if (activeCategory === 'time-logs' && timeLogsQuery.data) {
      headers = ['ID', 'Employee', 'Task', 'Started At', 'Ended At', 'Hours Spent', 'Billable', 'Verified At'];
      rows = buildTimeLogCsvRows(timeLogsQuery.data.timeLogs, employeesById, tasksById);
    } else if (activeCategory === 'capacity-leaves' && capacityQuery.data) {
      headers = [
        'ID',
        'Employee Name',
        'Employee ID',
        'Employee Position',
        'Department',
        'Type',
        'Status',
        'Start Date',
        'End Date',
        'Actioned By Name',
        'Actioned By Employee ID',
        'Actioned By Position',
      ];
      rows = buildCapacityLeaveCsvRows(capacityQuery.data.leaves, employeesById);
    } else if (activeCategory === 'finance' && role === 'director' && financeQuery.data) {
      headers = ['Metric', 'Amount (INR)'];
      const s = financeQuery.data.summary;
      rows = [
        ['Total Contract Value', s.totalContractValue],
        ['Total Invoiced Amount', s.totalInvoicedAmount],
        ['Net Payments Received', s.totalReceivedPayments],
        ['Outstanding Payments', s.totalOutstandingPayments],
        ['Overdue Invoices Count', s.overdueInvoicesCount],
        ['Total Expenses', s.totalExpenses],
        ['Net Cash Flow', s.netCashFlow],
      ];
    } else if (activeCategory === 'commercial' && commercialQuery.data) {
      headers = ['ID', 'Title', 'Status', 'Verified Amount', 'Submitted At'];
      rows = commercialQuery.data.submissions.map((sub) => [
        sub.id,
        sub.title,
        sub.status,
        sub.verified_amount ?? '',
        sub.saved_at,
      ]);
    }

    if (headers.length === 0) {
      return;
    }

    const csv = buildCsvContent(headers, rows);
    // Prepend UTF-8 BOM so spreadsheet apps (e.g., Excel) decode non-ASCII characters accurately.
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cms-ems-${activeCategory}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Reports & Analytics</h1>
          <p className="mt-1 text-sm text-slate-600">
            Authorized operational and financial analytics based on live database records.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={activeQuery.isLoading || !activeQuery.data || !filtersValidation.success}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {authorizedCategories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => {
              setSelectedCategory(category);
              setStatusFilter('');
            }}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              activeCategory === category
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {CATEGORY_LABELS[category]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="report-preset">
            Date Range (Asia/Kolkata)
          </label>
          <select
            id="report-preset"
            value={preset}
            onChange={(e) => setPreset(e.target.value as DatePreset)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        {preset === 'custom' ? (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="report-start">
                Start Date
              </label>
              <input
                id="report-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="report-end">
                End Date
              </label>
              <input
                id="report-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </>
        ) : null}

        {activeCategory === 'crm' ? (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="report-crm-stage">
              Lead Stage
            </label>
            <select
              id="report-crm-stage"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              <option value="">All Stages</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="qualified">Qualified</option>
              <option value="proposal">Proposal</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
            </select>
          </div>
        ) : null}

        {activeCategory === 'capacity-leaves' && role !== 'employee' ? (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="report-dept">
              Department
            </label>
            <input
              id="report-dept"
              type="text"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              placeholder="Filter department"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        ) : null}

        {!filtersValidation.success ? (
          <p className="text-xs font-medium text-rose-600">
            {filtersValidation.error.issues[0]?.message ?? 'Invalid date range.'}
          </p>
        ) : null}
      </div>

      {activeQuery.isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading {CATEGORY_LABELS[activeCategory]} report...
        </div>
      ) : activeQuery.isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {activeQuery.error instanceof Error
            ? activeQuery.error.message
            : 'Unable to load report data.'}
        </div>
      ) : activeCategory === 'crm' && crmQuery.data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard label="Active Clients" value={crmQuery.data.totalActiveClients} />
            <KpiCard label="Total Leads" value={crmQuery.data.totalLeads} />
            <KpiCard label="Won Leads" value={crmQuery.data.wonLeads} />
            <KpiCard label="Lost Leads" value={crmQuery.data.lostLeads} />
            <KpiCard label="Conversion Rate" value={`${crmQuery.data.conversionRate}%`} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <DistributionList title="Lead Status Distribution" items={crmQuery.data.statusDistribution} />
            <DistributionList title="Lead Source Distribution" items={crmQuery.data.sourceDistribution} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Overdue Follow-ups" value={crmQuery.data.overdueFollowUps} />
            <KpiCard label="Due Today" value={crmQuery.data.dueTodayFollowUps} />
            <KpiCard label="Upcoming Follow-ups" value={crmQuery.data.upcomingFollowUps} />
          </div>
          {crmQuery.data.leads.some((lead) => lead.stage === 'lost') ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">
                Lost Leads ({crmQuery.data.leads.filter((lead) => lead.stage === 'lost').length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Code</th>
                      <th className="py-2 pr-3 font-medium">Lead</th>
                      <th className="py-2 pr-3 font-medium">Prospect</th>
                      <th className="py-2 pr-3 font-medium">Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crmQuery.data.leads
                      .filter((lead) => lead.stage === 'lost')
                      .map((lead) => (
                        <tr key={lead.id} className="border-b border-slate-100 last:border-0">
                          <td className="py-2 pr-3 font-mono text-slate-700">
                            {formatShortCode('LED', lead.id)}
                          </td>
                          <td className="py-2 pr-3 font-medium text-slate-900">{lead.title}</td>
                          <td className="py-2 pr-3 text-slate-700">{lead.prospect_name}</td>
                          <td className="py-2 pr-3 text-slate-600">{lead.outcome || '—'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      ) : activeCategory === 'projects' && projectsQuery.data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Total Projects" value={projectsQuery.data.totalProjects} />
            <KpiCard label="Active Projects" value={projectsQuery.data.activeProjects} />
            <KpiCard label="Completed Projects" value={projectsQuery.data.completedProjects} />
            <KpiCard label="Overdue Projects" value={projectsQuery.data.overdueProjects} />
          </div>
          <DistributionList title="Project Status Distribution" items={projectsQuery.data.statusDistribution} />
        </div>
      ) : activeCategory === 'tasks' && tasksQuery.data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard label="Total Tasks" value={tasksQuery.data.totalTasks} />
            <KpiCard label="Completed Tasks" value={tasksQuery.data.completedTasks} />
            <KpiCard label="Pending Tasks" value={tasksQuery.data.pendingTasks} />
            <KpiCard label="Overdue Tasks" value={tasksQuery.data.overdueTasks} />
            <KpiCard label="Completion Rate" value={`${tasksQuery.data.completionRate}%`} />
          </div>
          <DistributionList title="Task Status Distribution" items={tasksQuery.data.statusDistribution} />
        </div>
      ) : activeCategory === 'time-logs' && timeLogsQuery.data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Recorded Hours" value={formatHoursAsHoursMinutes(timeLogsQuery.data.totalRecordedHours)} />
            <KpiCard label="Verified Hours" value={formatHoursAsHoursMinutes(timeLogsQuery.data.verifiedHours)} />
            <KpiCard label="Unverified Hours" value={formatHoursAsHoursMinutes(timeLogsQuery.data.unverifiedHours)} />
            <KpiCard label="Running Timers Excluded" value={timeLogsQuery.data.activeTimersExcluded} />
          </div>
        </div>
      ) : activeCategory === 'capacity-leaves' && capacityQuery.data ? (
        <div className="space-y-6">
          <div className={`grid gap-4 sm:grid-cols-2 ${role === 'employee' ? 'lg:grid-cols-4' : 'lg:grid-cols-5'}`}>
            {role !== 'employee' ? (
              <KpiCard label="Active Employees" value={capacityQuery.data.activeEmployees} />
            ) : null}
            <KpiCard label="Daily Capacity" value={formatMinutesAsHoursMinutes(capacityQuery.data.totalDailyCapacityMinutes)} />
            <KpiCard label="Pending Leaves" value={capacityQuery.data.pendingLeaves} />
            <KpiCard label="Approved Leaves" value={capacityQuery.data.approvedLeaves} />
            <KpiCard label="Rejected Leaves" value={capacityQuery.data.rejectedLeaves} />
          </div>
          <DistributionList
            title="Department Employee Distribution"
            items={capacityQuery.data.departmentDistribution}
          />
        </div>
      ) : activeCategory === 'finance' && role === 'director' && financeQuery.data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Contract Value" value={formatInr(financeQuery.data.summary.totalContractValue)} />
          <KpiCard label="Invoiced Amount" value={formatInr(financeQuery.data.summary.totalInvoicedAmount)} />
          <KpiCard label="Net Payments Received" value={formatInr(financeQuery.data.summary.totalReceivedPayments)} />
          <KpiCard label="Outstanding Payments" value={formatInr(financeQuery.data.summary.totalOutstandingPayments)} />
          <KpiCard label="Overdue Invoices" value={financeQuery.data.summary.overdueInvoicesCount} />
          <KpiCard label="Total Expenses" value={formatInr(financeQuery.data.summary.totalExpenses)} />
          <KpiCard label="Net Cash Flow" value={formatInr(financeQuery.data.summary.netCashFlow)} />
        </div>
      ) : activeCategory === 'commercial' && commercialQuery.data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Total Submissions" value={commercialQuery.data.totalSubmissions} />
          <KpiCard label="Pending Review" value={commercialQuery.data.pendingCount} />
          <KpiCard label="Approved" value={commercialQuery.data.approvedCount} />
          <KpiCard label="Rejected" value={commercialQuery.data.rejectedCount} />
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <BarChart3 className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-900">No report data available</p>
        </div>
      )}
    </div>
  );
}
