import { describe, expect, it } from 'vitest'
import { getNavItemsForRole } from '@/components/layout/navigation'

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
  })
})
