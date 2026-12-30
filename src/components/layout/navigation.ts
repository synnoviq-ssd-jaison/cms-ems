import {
  Activity,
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
  MailSearch,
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
    roles: ['system_manager', 'dept_lead', 'employee'],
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
    label: 'Live Team Attendance',
    to: '/director/attendance',
    icon: Activity,
    roles: ['director', 'system_manager', 'dept_lead'],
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
  {
    label: 'Email Audit Logs',
    to: '/director/email-audit-logs',
    icon: MailSearch,
    roles: ['director'],
  },
]

export interface NavGroup {
  type: 'group'
  id: 'tasks' | 'employee-directory'
  label: string
  icon: typeof LayoutDashboard
  items: readonly NavItem[]
}

export interface NavLinkEntry extends NavItem {
  type: 'item'
}

export type NavEntry = NavLinkEntry | NavGroup

export const NAV_STRUCTURE: readonly NavEntry[] = [
  {
    type: 'item',
    label: 'Dashboard',
    to: '/',
    icon: LayoutDashboard,
    end: true,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    type: 'item',
    label: 'Clients',
    to: '/clients',
    icon: Users,
    roles: ['director', 'system_manager', 'dept_lead'],
  },
  {
    type: 'item',
    label: 'Leads',
    to: '/leads',
    icon: Target,
    roles: ['director', 'system_manager', 'dept_lead'],
  },
  {
    type: 'item',
    label: 'Projects',
    to: '/projects',
    icon: FolderKanban,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    type: 'group',
    id: 'tasks',
    label: 'Tasks',
    icon: ListTodo,
    items: [
      {
        label: 'Task Management',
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
        label: 'Time Log',
        to: '/time-logs',
        icon: Clock,
        roles: ['director', 'system_manager', 'dept_lead'],
      },
      {
        label: 'My Time Log',
        to: '/my-time-logs',
        icon: Timer,
        roles: ['director', 'system_manager', 'dept_lead', 'employee'],
      },
    ],
  },
  {
    type: 'group',
    id: 'employee-directory',
    label: 'Employee Directory',
    icon: Contact,
    items: [
      {
        label: 'Employee Directory',
        to: '/employees',
        icon: Contact,
        roles: ['director', 'system_manager', 'dept_lead'],
      },
      {
        label: 'Employee Profile',
        to: '/employees',
        icon: Contact,
        roles: ['employee'],
      },
      {
        label: 'Leave Management',
        to: '/leaves',
        icon: CalendarDays,
        roles: ['director', 'system_manager', 'dept_lead', 'employee'],
      },
      {
        label: 'Leave Approval',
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
        label: 'Live Team Attendance',
        to: '/director/attendance',
        icon: Activity,
        roles: ['director', 'system_manager', 'dept_lead'],
      },
    ],
  },
  {
    type: 'item',
    label: 'My Submissions',
    to: '/my-commercial-submissions',
    icon: FileSpreadsheet,
    roles: ['system_manager', 'dept_lead', 'employee'],
  },
  {
    type: 'item',
    label: 'Reports',
    to: '/reports',
    icon: BarChart3,
    roles: ['director', 'system_manager', 'dept_lead', 'employee'],
  },
  {
    type: 'item',
    label: 'Finance',
    to: '/director/finance',
    icon: DollarSign,
    roles: ['director'],
  },
  {
    type: 'item',
    label: 'Commercial Review',
    to: '/director/commercial-submissions',
    icon: FileSpreadsheet,
    roles: ['director'],
  },
  {
    type: 'item',
    label: 'Email Audit Logs',
    to: '/director/email-audit-logs',
    icon: MailSearch,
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

export function getNavEntriesForRole(
  role: UserRole | undefined | null,
  isActive: boolean = true,
  userId?: string | null,
): NavEntry[] {
  if (!role || !isActive || !VALID_ROLES.includes(role)) {
    return []
  }

  return NAV_STRUCTURE.flatMap<NavEntry>((entry) => {
    if (entry.type === 'item') {
      return entry.roles.includes(role) ? [entry] : []
    }

    const authorizedItems = entry.items
      .filter((child) => child.roles.includes(role))
      .map((child) =>
        child.label === 'Employee Profile' && userId
          ? { ...child, to: `/employees/${userId}` }
          : child,
      )
    if (authorizedItems.length === 0) {
      return []
    }

    return [{ ...entry, items: authorizedItems }]
  })
}

export function isPathInNavGroup(pathname: string, group: NavGroup): boolean {
  return group.items.some((item) =>
    item.end
      ? pathname === item.to
      : pathname === item.to || pathname.startsWith(`${item.to}/`),
  )
}
