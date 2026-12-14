import { describe, expect, it } from 'vitest'
import { getNavItemsForRole } from '@/components/layout/navigation'

describe('role-based sidebar navigation', () => {
  it('allows director access to Dashboard, Clients, Leads, User Management, and Finance', () => {
    const labels = getNavItemsForRole('director', true).map((i) => i.label)
    expect(labels).toEqual([
      'Dashboard',
      'Clients',
      'Leads',
      'Projects',
      'Tasks',
      'My Tasks',
      'My Time Logs',
      'Time Logs',
      'User Management',
      'Finance',
    ])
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
      'Time Logs',
    ])
    expect(leadLabels).toEqual([
      'Dashboard',
      'Clients',
      'Leads',
      'Projects',
      'Tasks',
      'My Tasks',
      'My Time Logs',
      'Time Logs',
    ])
    expect(managerLabels).not.toContain('Finance')
    expect(managerLabels).not.toContain('User Management')
  })

  it('restricts employee to Dashboard only', () => {
    const labels = getNavItemsForRole('employee', true).map((i) => i.label)
    expect(labels).toEqual(['Dashboard', 'Projects', 'My Tasks', 'My Time Logs'])
  })

  it('returns empty navigation for inactive, missing, or invalid roles', () => {
    expect(getNavItemsForRole('director', false)).toEqual([])
    expect(getNavItemsForRole(null, true)).toEqual([])
    expect(getNavItemsForRole(undefined, true)).toEqual([])
    expect(getNavItemsForRole('invalid_role' as never, true)).toEqual([])
  })
})
