import type { UserProfile, UserRole } from '@/modules/auth';
import type { Client } from '@/modules/crm/types/crm.types';
import { listClients } from '@/modules/crm/services/clients.service';
import { listLeads, type LeadRecord } from '@/modules/crm/services/leads.service';
import {
  listDirectorSubmissions,
  listMyCommercialSubmissions,
  type CommercialSubmissionRecord,
} from '@/modules/finance/services/commercial-submissions.service';
import {
  calculateFinanceSummary,
  listContracts,
  listExpenses,
  listInvoices,
  type FinanceContractRecord,
  type FinanceExpenseRecord,
  type FinanceInvoiceRecord,
  type FinanceSummary,
} from '@/modules/finance/services/finance.service';
import { listLeaves, type LeaveRecord } from '@/modules/leaves/services/leaves.service';
import { listProjects, type ProjectRecord } from '@/modules/projects/services/projects.service';
import { listTasks, type TaskRecord } from '@/modules/tasks/services/tasks.service';
import {
  listTimeLogs,
  type TimeLogRecord,
} from '@/modules/time-logs/services/time-logs.service';
import { listDirectoryEmployees } from '@/modules/users/services/employee-capacity.service';
import { listEmployees } from '@/modules/users/services/users.service';
import type { ReportCategory, ReportFilters } from '../schemas/reports.schemas';
import {
  computeDailyCapacityMinutes,
  getKolkataDateBounds,
  getKolkataTodayString,
  isDateInRange,
  safePercentage,
  toKolkataDateString,
} from '../utils/reports.utils';

export interface DistributionItem {
  label: string;
  count: number;
  percentage: number;
}

export interface CrmReportSummary {
  totalActiveClients: number;
  totalLeads: number;
  wonLeads: number;
  lostLeads: number;
  conversionRate: number;
  statusDistribution: DistributionItem[];
  sourceDistribution: DistributionItem[];
  overdueFollowUps: number;
  dueTodayFollowUps: number;
  upcomingFollowUps: number;
  leads: LeadRecord[];
}

export interface ProjectReportSummary {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  overdueProjects: number;
  statusDistribution: DistributionItem[];
  projects: ProjectRecord[];
}

export interface TaskReportSummary {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionRate: number;
  statusDistribution: DistributionItem[];
  employeeWorkload: Array<{ employeeId: string; count: number }>;
  tasks: TaskRecord[];
}

export interface TimeLogReportSummary {
  totalRecordedHours: number;
  verifiedHours: number;
  unverifiedHours: number;
  activeTimersExcluded: number;
  employeeHours: Array<{ employeeId: string; hours: number }>;
  projectHours: Array<{ projectId: string; hours: number }>;
  timeLogs: TimeLogRecord[];
}

export interface CapacityLeaveReportSummary {
  activeEmployees: number;
  totalDailyCapacityHours: number;
  totalDailyCapacityMinutes: number;
  departmentDistribution: DistributionItem[];
  pendingLeaves: number;
  approvedLeaves: number;
  rejectedLeaves: number;
  leaves: LeaveRecord[];
  employees: UserProfile[];
}

export interface FinanceReportSummary {
  summary: FinanceSummary;
  contracts: FinanceContractRecord[];
  invoices: FinanceInvoiceRecord[];
  expenses: FinanceExpenseRecord[];
}

export interface CommercialReportSummary {
  totalSubmissions: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  submissions: CommercialSubmissionRecord[];
}

export function getAuthorizedReportCategories(role: UserRole | null | undefined): ReportCategory[] {
  if (!role) {
    return [];
  }
  if (role === 'director') {
    return ['crm', 'projects', 'tasks', 'time-logs', 'capacity-leaves', 'finance', 'commercial'];
  }
  if (role === 'system_manager' || role === 'dept_lead') {
    return ['crm', 'projects', 'tasks', 'time-logs', 'capacity-leaves', 'commercial'];
  }
  return ['projects', 'tasks', 'time-logs', 'capacity-leaves', 'commercial'];
}

function buildDistribution(counts: Map<string, number>, total: number): DistributionItem[] {
  return Array.from(counts.entries())
    .map(([label, count]) => ({
      label,
      count,
      percentage: safePercentage(count, total),
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeCrmReport(
  clients: Client[],
  leads: LeadRecord[],
  filters: ReportFilters,
  today: string = getKolkataTodayString(),
): CrmReportSummary {
  const activeClients = clients.filter((client) => !client.isArchived);
  const bounds = getKolkataDateBounds(filters.preset, filters.startDate, filters.endDate);
  const filteredLeads = leads.filter((lead) => {
    if (lead.deleted_at) {
      return false;
    }
    if (filters.status && lead.stage.toLowerCase() !== filters.status.toLowerCase()) {
      return false;
    }
    if (filters.employeeId && lead.owner_id !== filters.employeeId) {
      return false;
    }
    return (
      isDateInRange(lead.created_at, bounds.startDate, bounds.endDate) ||
      isDateInRange(lead.updated_at, bounds.startDate, bounds.endDate)
    );
  });

  const statusCounts = new Map<string, number>();
  const sourceCounts = new Map<string, number>();
  let wonLeads = 0;
  let lostLeads = 0;
  let overdueFollowUps = 0;
  let dueTodayFollowUps = 0;
  let upcomingFollowUps = 0;

  for (const lead of filteredLeads) {
    statusCounts.set(lead.stage, (statusCounts.get(lead.stage) ?? 0) + 1);
    const sourceKey = lead.source?.trim() || 'unspecified';
    sourceCounts.set(sourceKey, (sourceCounts.get(sourceKey) ?? 0) + 1);

    if (lead.stage === 'won') {
      wonLeads += 1;
    } else if (lead.stage === 'lost') {
      lostLeads += 1;
    }

    if (lead.next_followup_at && lead.stage !== 'won' && lead.stage !== 'lost') {
      const followDate = toKolkataDateString(lead.next_followup_at);
      if (followDate < today) {
        overdueFollowUps += 1;
      } else if (followDate === today) {
        dueTodayFollowUps += 1;
      } else {
        upcomingFollowUps += 1;
      }
    }
  }

  return {
    totalActiveClients: activeClients.length,
    totalLeads: filteredLeads.length,
    wonLeads,
    lostLeads,
    conversionRate: safePercentage(wonLeads, filteredLeads.length),
    statusDistribution: buildDistribution(statusCounts, filteredLeads.length),
    sourceDistribution: buildDistribution(sourceCounts, filteredLeads.length),
    overdueFollowUps,
    dueTodayFollowUps,
    upcomingFollowUps,
    leads: filteredLeads,
  };
}

export function computeProjectReport(
  projects: ProjectRecord[],
  filters: ReportFilters,
  today: string = getKolkataTodayString(),
): ProjectReportSummary {
  const filtered = projects.filter((project) => {
    if (project.deleted_at) {
      return false;
    }
    if (filters.status && project.status !== filters.status) {
      return false;
    }
    if (filters.projectId && project.id !== filters.projectId) {
      return false;
    }
    return true;
  });

  const statusCounts = new Map<string, number>();
  let activeProjects = 0;
  let completedProjects = 0;
  let overdueProjects = 0;

  for (const project of filtered) {
    statusCounts.set(project.status, (statusCounts.get(project.status) ?? 0) + 1);
    if (project.status === 'active') {
      activeProjects += 1;
    } else if (project.status === 'completed') {
      completedProjects += 1;
    }
    const targetEnd = toKolkataDateString(project.target_end);
    if (
      targetEnd &&
      project.status !== 'completed' &&
      project.status !== 'cancelled' &&
      project.status !== 'archived' &&
      targetEnd < today
    ) {
      overdueProjects += 1;
    }
  }

  return {
    totalProjects: filtered.length,
    activeProjects,
    completedProjects,
    overdueProjects,
    statusDistribution: buildDistribution(statusCounts, filtered.length),
    projects: filtered,
  };
}

export function computeTaskReport(
  tasks: TaskRecord[],
  filters: ReportFilters,
  today: string = getKolkataTodayString(),
): TaskReportSummary {
  const filtered = tasks.filter((task) => {
    if (filters.status && task.status !== filters.status) {
      return false;
    }
    if (filters.projectId && task.project_id !== filters.projectId) {
      return false;
    }
    if (filters.employeeId && task.assignee_id !== filters.employeeId) {
      return false;
    }
    return true;
  });

  const statusCounts = new Map<string, number>();
  const employeeCounts = new Map<string, number>();
  let completedTasks = 0;
  let pendingTasks = 0;
  let overdueTasks = 0;

  for (const task of filtered) {
    statusCounts.set(task.status, (statusCounts.get(task.status) ?? 0) + 1);
    if (task.assignee_id) {
      employeeCounts.set(task.assignee_id, (employeeCounts.get(task.assignee_id) ?? 0) + 1);
    }
    if (task.status === 'done') {
      completedTasks += 1;
    } else {
      pendingTasks += 1;
      const dueDate = toKolkataDateString(task.due_date);
      if (dueDate && dueDate < today) {
        overdueTasks += 1;
      }
    }
  }

  return {
    totalTasks: filtered.length,
    completedTasks,
    pendingTasks,
    overdueTasks,
    completionRate: safePercentage(completedTasks, filtered.length),
    statusDistribution: buildDistribution(statusCounts, filtered.length),
    employeeWorkload: Array.from(employeeCounts.entries())
      .map(([employeeId, count]) => ({ employeeId, count }))
      .sort((a, b) => b.count - a.count),
    tasks: filtered,
  };
}

export function computeTimeLogReport(
  timeLogs: TimeLogRecord[],
  filters: ReportFilters,
): TimeLogReportSummary {
  const bounds = getKolkataDateBounds(filters.preset, filters.startDate, filters.endDate);
  let activeTimersExcluded = 0;

  const finalized = timeLogs.filter((log) => {
    if (!log.ended_at) {
      activeTimersExcluded += 1;
      return false;
    }
    if (filters.employeeId && log.user_id !== filters.employeeId) {
      return false;
    }
    return isDateInRange(log.started_at, bounds.startDate, bounds.endDate);
  });

  let totalMinutes = 0;
  let verifiedMinutes = 0;
  const employeeMins = new Map<string, number>();

  for (const log of finalized) {
    const startMs = log.started_at ? new Date(log.started_at).getTime() : Number.NaN;
    const endMs = log.ended_at ? new Date(log.ended_at).getTime() : Number.NaN;
    const mins =
      Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
        ? Math.round((endMs - startMs) / 60000)
        : 0;
    totalMinutes += mins;
    if (log.verified_at) {
      verifiedMinutes += mins;
    }
    employeeMins.set(log.user_id, (employeeMins.get(log.user_id) ?? 0) + mins);
  }

  const roundHours = (mins: number) => Math.round((mins / 60) * 100) / 100;

  return {
    totalRecordedHours: roundHours(totalMinutes),
    verifiedHours: roundHours(verifiedMinutes),
    unverifiedHours: roundHours(Math.max(0, totalMinutes - verifiedMinutes)),
    activeTimersExcluded,
    employeeHours: Array.from(employeeMins.entries())
      .map(([employeeId, mins]) => ({ employeeId, hours: roundHours(mins) }))
      .sort((a, b) => b.hours - a.hours),
    projectHours: [],
    timeLogs: finalized,
  };
}

function getCapacityLeaveBounds(filters: ReportFilters): {
  startDate: string;
  endDate: string;
} {
  const bounds = getKolkataDateBounds(filters.preset, filters.startDate, filters.endDate);
  if (filters.preset === 'month') {
    const [yearStr, monthStr] = bounds.startDate.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    if (Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12) {
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      return {
        startDate: bounds.startDate,
        endDate: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
      };
    }
  }
  if (filters.preset === 'week') {
    const mondayUtc = new Date(`${bounds.startDate}T00:00:00Z`);
    if (!Number.isNaN(mondayUtc.getTime())) {
      const sundayUtc = new Date(mondayUtc.getTime() + 6 * 86_400_000);
      return {
        startDate: bounds.startDate,
        endDate: sundayUtc.toISOString().slice(0, 10),
      };
    }
  }
  return bounds;
}

export function computeCapacityLeaveReport(
  employees: UserProfile[],
  leaves: LeaveRecord[],
  filters: ReportFilters,
): CapacityLeaveReportSummary {
  const bounds = getCapacityLeaveBounds(filters);

  const normalizedDepartmentFilter = filters.department?.trim().toLowerCase();

  const filteredEmployees = employees.filter((emp) => {
    if (
      normalizedDepartmentFilter &&
      emp.department.trim().toLowerCase() !== normalizedDepartmentFilter
    ) {
      return false;
    }
    if (filters.employeeId && emp.id !== filters.employeeId) {
      return false;
    }
    return true;
  });

  const allowedEmployeeIds = new Set(filteredEmployees.map((emp) => emp.id));

  const activeEmployees = filteredEmployees.filter((emp) => emp.is_active);
  const deptCounts = new Map<string, number>();
  let totalDailyCapacityHours = 0;

  for (const emp of activeEmployees) {
    deptCounts.set(emp.department, (deptCounts.get(emp.department) ?? 0) + 1);
    totalDailyCapacityHours += Number(emp.daily_capacity_hrs ?? 0);
  }

  const filteredLeaves = leaves.filter((leave) => {
    if (normalizedDepartmentFilter && !allowedEmployeeIds.has(leave.user_id)) {
      return false;
    }
    if (filters.employeeId && leave.user_id !== filters.employeeId) {
      return false;
    }
    if (filters.status && leave.status !== filters.status) {
      return false;
    }
    const leaveStart = toKolkataDateString(leave.start_date);
    const leaveEnd = toKolkataDateString(leave.end_date) || leaveStart;
    return Boolean(leaveStart) && leaveStart <= bounds.endDate && leaveEnd >= bounds.startDate;
  });

  let pendingLeaves = 0;
  let approvedLeaves = 0;
  let rejectedLeaves = 0;

  for (const leave of filteredLeaves) {
    if (leave.status === 'pending') {
      pendingLeaves += 1;
    } else if (leave.status === 'approved') {
      approvedLeaves += 1;
    } else if (leave.status === 'rejected') {
      rejectedLeaves += 1;
    }
  }

  return {
    activeEmployees: activeEmployees.length,
    totalDailyCapacityHours,
    totalDailyCapacityMinutes: computeDailyCapacityMinutes(activeEmployees.length),
    departmentDistribution: buildDistribution(deptCounts, activeEmployees.length),
    pendingLeaves,
    approvedLeaves,
    rejectedLeaves,
    leaves: filteredLeaves,
    employees: filteredEmployees,
  };
}

export function computeCommercialReport(
  submissions: CommercialSubmissionRecord[],
  filters: ReportFilters,
): CommercialReportSummary {
  const bounds = getKolkataDateBounds(filters.preset, filters.startDate, filters.endDate);
  const filtered = submissions.filter((item) => {
    if (filters.status && item.status !== filters.status) {
      return false;
    }
    if (filters.projectId && item.project_id !== filters.projectId) {
      return false;
    }
    return isDateInRange(item.saved_at, bounds.startDate, bounds.endDate);
  });

  let pendingCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;

  for (const item of filtered) {
    if (item.status === 'pending') {
      pendingCount += 1;
    } else if (item.status === 'approved') {
      approvedCount += 1;
    } else if (item.status === 'rejected') {
      rejectedCount += 1;
    }
  }

  return {
    totalSubmissions: filtered.length,
    pendingCount,
    approvedCount,
    rejectedCount,
    submissions: filtered,
  };
}

export async function fetchCrmReport(filters: ReportFilters): Promise<CrmReportSummary> {
  const [clients, leads] = await Promise.all([listClients(), listLeads()]);
  return computeCrmReport(clients, leads, filters);
}

export async function fetchProjectReport(filters: ReportFilters): Promise<ProjectReportSummary> {
  const projects = await listProjects();
  return computeProjectReport(projects, filters);
}

export async function fetchTaskReport(filters: ReportFilters): Promise<TaskReportSummary> {
  const tasks = await listTasks();
  return computeTaskReport(tasks, filters);
}

export async function fetchTimeLogReport(
  role: UserRole,
  userId: string,
  filters: ReportFilters,
): Promise<TimeLogReportSummary> {
  const logs =
    role === 'employee' ? await listTimeLogs({ userId }) : await listTimeLogs();
  return computeTimeLogReport(logs, filters);
}

export async function fetchCapacityLeaveReport(
  role: UserRole,
  filters: ReportFilters,
): Promise<CapacityLeaveReportSummary> {
  const [employees, leaves] = await Promise.all([
    role === 'director' ? listEmployees(role) : listDirectoryEmployees(),
    listLeaves(),
  ]);
  return computeCapacityLeaveReport(employees, leaves, filters);
}

export async function fetchFinanceReport(): Promise<FinanceReportSummary> {
  const [contracts, invoices, expenses] = await Promise.all([
    listContracts(),
    listInvoices(),
    listExpenses(),
  ]);
  return {
    summary: calculateFinanceSummary(contracts, invoices, expenses),
    contracts,
    invoices,
    expenses,
  };
}

export async function fetchCommercialReport(
  role: UserRole,
  userId: string,
  filters: ReportFilters,
): Promise<CommercialReportSummary> {
  const submissions =
    role === 'director'
      ? await listDirectorSubmissions()
      : await listMyCommercialSubmissions(userId);
  return computeCommercialReport(submissions, filters);
}
