import { describe, expect, it } from 'vitest'
import {
  getNavEntriesForRole,
  getNavItemsForRole,
  isPathInNavGroup,
} from '@/components/layout/navigation'

describe('role-based sidebar navigation', () => {
  it('allows director access to Dashboard, Clients, Leads, User Management, Finance, and Commercial Review without My Submissions', () => {
    const navItems = getNavItemsForRole('director', true)
    const labels = navItems.map((i) => i.label)
    const routes = navItems.map((i) => i.to)
    expect(labels).toEqual([
      'Dashboard',
      'Clients',
      'Leads',
      'Projects',
      'Tasks',
      'My Tasks',
      'My Time Logs',
      'Reports',
      'Time Logs',
      'Employee Directory',
      'Leave Management',
      'Leave Approvals',
      'User Management',
      'Finance',
      'Commercial Review',
    ])
    expect(labels).not.toContain('My Submissions')
    expect(routes).not.toContain('/my-commercial-submissions')
    expect(routes).toContain('/director/commercial-submissions')
  })

  it('hides User Management and Finance from system_manager and dept_lead', () => {
    const managerLabels = getNavItemsForRole('system_manager', true).map((i) => i.label)
    const leadLabels = getNavItemsForRole('dept_lead', true).map((i) => i.label)

    expect(managerLabels).toEqual([
      'Dashboard',
      'Clients',
      'Leads',
      'Projects',
      'Tasks',
      'My Tasks',
      'My Time Logs',
      'My Submissions',
      'Reports',
      'Time Logs',
      'Employee Directory',
      'Leave Management',
      'Leave Approvals',
    ])
    expect(leadLabels).toEqual([
      'Dashboard',
      'Clients',
      'Leads',
      'Projects',
      'Tasks',
      'My Tasks',
      'My Time Logs',
      'My Submissions',
      'Reports',
      'Time Logs',
      'Employee Directory',
      'Leave Management',
      'Leave Approvals',
    ])
    expect(managerLabels).not.toContain('Finance')
    expect(managerLabels).not.toContain('Commercial Review')
    expect(managerLabels).not.toContain('User Management')
  })

  it('restricts employee to Dashboard, Projects, My Tasks, My Time Logs, My Submissions, Employee Directory, and Leave Management', () => {
    const labels = getNavItemsForRole('employee', true).map((i) => i.label)
    expect(labels).toEqual([
      'Dashboard',
      'Projects',
      'My Tasks',
      'My Time Logs',
      'My Submissions',
      'Reports',
      'Employee Directory',
      'Leave Management',
    ])
    expect(labels).not.toContain('Leave Approvals')
  })

  it('returns empty navigation for inactive, missing, or invalid roles', () => {
    expect(getNavItemsForRole('director', false)).toEqual([])
    expect(getNavItemsForRole(null, true)).toEqual([])
    expect(getNavItemsForRole(undefined, true)).toEqual([])
    expect(getNavItemsForRole('invalid_role' as never, true)).toEqual([])
    expect(getNavEntriesForRole('director', false)).toEqual([])
  })

  it('groups Tasks and Employee Directory dropdowns with role-based filtering and active path matching', () => {
    const directorEntries = getNavEntriesForRole('director', true)
    const tasksGroup = directorEntries.find((e) => e.type === 'group' && e.id === 'tasks')
    const empGroup = directorEntries.find(
      (e) => e.type === 'group' && e.id === 'employee-directory',
    )

    expect(tasksGroup?.type).toBe('group')
    if (tasksGroup?.type === 'group') {
      expect(tasksGroup.items.map((i) => i.label)).toEqual([
        'Task Management',
        'My Tasks',
        'Time Log',
        'My Time Log',
      ])
      expect(isPathInNavGroup('/tasks/123', tasksGroup)).toBe(true)
      expect(isPathInNavGroup('/clients', tasksGroup)).toBe(false)
    }

    expect(empGroup?.type).toBe('group')
    if (empGroup?.type === 'group') {
      expect(empGroup.items.map((i) => i.label)).toEqual([
        'Employee Directory',
        'Leave Management',
        'Leave Approval',
        'User Management',
      ])
    }

    const employeeEntries = getNavEntriesForRole('employee', true)
    const empTasks = employeeEntries.find((e) => e.type === 'group' && e.id === 'tasks')
    const empDir = employeeEntries.find(
      (e) => e.type === 'group' && e.id === 'employee-directory',
    )
    if (empTasks?.type === 'group') {
      expect(empTasks.items.map((i) => i.label)).toEqual(['My Tasks', 'My Time Log'])
    }
    if (empDir?.type === 'group') {
      expect(empDir.items.map((i) => i.label)).toEqual([
        'Employee Directory',
        'Leave Management',
      ])
    }
  })
})
