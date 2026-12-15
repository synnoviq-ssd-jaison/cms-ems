import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Contact,
  DollarSign,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Target,
  Timer,
  UserCheck,
  Users,
} from 'lucide-react'
import type { UserRole } from '@/modules/auth'

export interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
  end?: boolean
  roles: readonly UserRole[]
}

const VALID_ROLES: readonly UserRole[] = [
  'director',
  'system_manager',
  'dept_lead',
  'employee',
]

export const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Dashboard',
    to: '/',
    icon: LayoutDashboard,
    end: true,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'Clients',
    to: '/clients',
    icon: Users,
    roles: ['director', 'system_manager', 'dept_lead'],
  },
  {
    label: 'Leads',
    to: '/leads',
    icon: Target,
    roles: ['director', 'system_manager', 'dept_lead'],
  },
  {
    label: 'Projects',
    to: '/projects',
    icon: FolderKanban,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'Tasks',
    to: '/tasks',
    icon: ListTodo,
    roles: ['director', 'system_manager', 'dept_lead'],
  },
  {
    label: 'My Tasks',
    to: '/my-tasks',
    icon: CheckSquare,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'My Time Logs',
    to: '/my-time-logs',
    icon: Timer,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'My Submissions',
    to: '/my-commercial-submissions',
    icon: FileSpreadsheet,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'Reports',
    to: '/reports',
    icon: BarChart3,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'Time Logs',
    to: '/time-logs',
    icon: Clock,
    roles: ['director', 'system_manager', 'dept_lead'],
  },
  {
    label: 'Employee Directory',
    to: '/employees',
    icon: Contact,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'Leave Management',
    to: '/leaves',
    icon: CalendarDays,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    label: 'Leave Approvals',
    to: '/leave-approvals',
    icon: ClipboardCheck,
    roles: ['director', 'system_manager', 'dept_lead'],
  },
  {
    label: 'User Management',
    to: '/director/users',
    icon: UserCheck,
    roles: ['director'],
  },
  {
    label: 'Finance',
    to: '/director/finance',
    icon: DollarSign,
    roles: ['director'],
  },
  {
    label: 'Commercial Review',
    to: '/director/commercial-submissions',
    icon: FileSpreadsheet,
    roles: ['director'],
  },
]

export function getNavItemsForRole(
  role: UserRole | undefined | null,
  isActive: boolean = true,
): NavItem[] {
  if (!role || !isActive || !VALID_ROLES.includes(role)) {
    return []
  }
  return NAV_ITEMS.filter((item) => item.roles.includes(role))
}
