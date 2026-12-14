import { useQuery } from '@tanstack/react-query';
import { useAuth, type UserRole } from '@/modules/auth';
import {
  useCapacityLeaveReport,
  useCommercialReport,
  useCrmReport,
  useFinanceReport,
  useProjectReport,
  useTaskReport,
  useTimeLogReport,
} from '@/modules/reports';
import { getActiveTimer } from '@/modules/time-logs/services/time-logs.service';

export interface QuickAction {
  label: string;
  to: string;
  roles: readonly UserRole[];
}

export const DASHBOARD_QUICK_ACTIONS: readonly QuickAction[] = [
  { label: 'Clients', to: '/clients', roles: ['director', 'system_manager', 'dept_lead'] },
  { label: 'Leads', to: '/leads', roles: ['director', 'system_manager', 'dept_lead'] },
  { label: 'Projects', to: '/projects', roles: ['director', 'system_manager', 'dept_lead', 'employee'] },
  { label: 'Tasks', to: '/tasks', roles: ['director', 'system_manager', 'dept_lead'] },
  { label: 'My Tasks', to: '/my-tasks', roles: ['director', 'system_manager', 'dept_lead', 'employee'] },
  { label: 'My Time Logs', to: '/my-time-logs', roles: ['director', 'system_manager', 'dept_lead', 'employee'] },
  { label: 'User Management', to: '/director/users', roles: ['director'] },
  { label: 'Finance', to: '/director/finance', roles: ['director'] },
  { label: 'Commercial Review', to: '/director/commercial-submissions', roles: ['director'] },
  { label: 'My Submissions', to: '/my-commercial-submissions', roles: ['director', 'system_manager', 'dept_lead', 'employee'] },
  { label: 'Reports', to: '/reports', roles: ['director', 'system_manager', 'dept_lead', 'employee'] },
];

export function getAuthorizedQuickActions(role: UserRole | null | undefined): QuickAction[] {
  if (!role) {
    return [];
  }
  return DASHBOARD_QUICK_ACTIONS.filter((action) => action.roles.includes(role));
}

export function useDashboardData() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const role = user?.role ?? null;
  const filters = { preset: 'month' as const };

  const projectsQuery = useProjectReport(userId, role, filters, 'projects');
  const tasksQuery = useTaskReport(userId, role, filters, 'tasks');
  const timeLogsQuery = useTimeLogReport(userId, role, filters, 'time-logs');
  const capacityQuery = useCapacityLeaveReport(userId, role, filters, 'capacity-leaves');
  const crmQuery = useCrmReport(userId, role, filters, 'crm');
  const financeQuery = useFinanceReport(userId, role, 'finance');
  const commercialQuery = useCommercialReport(userId, role, filters, 'commercial');

  const activeTimerQuery = useQuery({
    queryKey: ['dashboard', 'active-timer', userId],
    queryFn: () => getActiveTimer(userId!),
    enabled: Boolean(userId),
    refetchInterval: 30000,
  });

  return {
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
  };
}
