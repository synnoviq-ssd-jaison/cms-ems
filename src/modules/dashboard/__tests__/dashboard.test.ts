import { describe, expect, it } from 'vitest';
import { getAuthorizedQuickActions } from '@/modules/dashboard/hooks/useDashboardData';

describe('dashboard quick actions and role isolation', () => {
  it('allows director access to Finance, User Management, and Commercial Review quick actions', () => {
    const labels = getAuthorizedQuickActions('director').map((a) => a.label);
    expect(labels).toContain('Finance');
    expect(labels).toContain('User Management');
    expect(labels).toContain('Commercial Review');
    expect(labels).toContain('Reports');
  });

  it('hides Finance, User Management, and Commercial Review from system_manager and dept_lead', () => {
    for (const role of ['system_manager', 'dept_lead'] as const) {
      const labels = getAuthorizedQuickActions(role).map((a) => a.label);
      expect(labels).not.toContain('Finance');
      expect(labels).not.toContain('User Management');
      expect(labels).not.toContain('Commercial Review');
      expect(labels).toContain('Projects');
      expect(labels).toContain('Tasks');
      expect(labels).toContain('Reports');
    }
  });

  it('restricts employee quick actions to personal and authorized modules', () => {
    const labels = getAuthorizedQuickActions('employee').map((a) => a.label);
    expect(labels).toEqual([
      'Projects',
      'My Tasks',
      'My Time Logs',
      'My Submissions',
      'Reports',
    ]);
    expect(labels).not.toContain('Finance');
    expect(labels).not.toContain('Clients');
    expect(labels).not.toContain('Leads');
  });

  it('returns empty quick actions when role is missing', () => {
    expect(getAuthorizedQuickActions(null)).toEqual([]);
    expect(getAuthorizedQuickActions(undefined)).toEqual([]);
  });
});
