import { describe, expect, it } from 'vitest';
import dashboardPageSource from '@/modules/dashboard/pages/DashboardPage.tsx?raw';
import {
  getAuthorizedQuickActions,
  getCommercialCardViewState,
} from '@/modules/dashboard/hooks/useDashboardData';

describe('dashboard quick actions and role isolation', () => {
  it('allows director access to Finance, User Management, and Commercial Review quick actions without My Submissions', () => {
    const actions = getAuthorizedQuickActions('director');
    const labels = actions.map((a) => a.label);
    const routes = actions.map((a) => a.to);
    expect(labels).toContain('Finance');
    expect(labels).toContain('User Management');
    expect(labels).toContain('Commercial Review');
    expect(routes).toContain('/director/commercial-submissions');
    expect(labels).toContain('Reports');
    expect(labels).not.toContain('My Submissions');
    expect(routes).not.toContain('/my-commercial-submissions');
  });

  it('hides Finance, User Management, and Commercial Review from system_manager and dept_lead while preserving My Submissions', () => {
    for (const role of ['system_manager', 'dept_lead'] as const) {
      const actions = getAuthorizedQuickActions(role);
      const labels = actions.map((a) => a.label);
      const routes = actions.map((a) => a.to);
      expect(labels).not.toContain('Finance');
      expect(labels).not.toContain('User Management');
      expect(labels).not.toContain('Commercial Review');
      expect(labels).toContain('Projects');
      expect(labels).toContain('Tasks');
      expect(labels).toContain('My Submissions');
      expect(routes).toContain('/my-commercial-submissions');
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

describe('Pending Commercial dashboard card view state', () => {
  it('renders loading indicator without showing false zero counts', () => {
    const state = getCommercialCardViewState({
      isLoading: true,
      isError: false,
      error: null,
      data: undefined,
    });

    expect(state.value).toBe('...');
    expect(state.subtitle).toBe('Loading commercial submissions...');
    expect(state.employeeSummaryText).toBe('Checking...');
    expect(state.errorMessage).toBeNull();
  });

  it('renders explicit error state without falling back to misleading zero counts', () => {
    const state = getCommercialCardViewState({
      isLoading: false,
      isError: true,
      error: new Error('permission denied for table commercial_submissions'),
      data: undefined,
    });

    expect(state.value).toBe('Error');
    expect(state.subtitle).toBe('permission denied for table commercial_submissions');
    expect(state.subtitle).not.toContain('0 total submissions');
    expect(state.employeeSummaryText).toBe('permission denied for table commercial_submissions');
    expect(state.employeeSummaryText).not.toBe('No submissions');
    expect(state.tone).toBe('warning');
    expect(state.errorMessage).toBe('permission denied for table commercial_submissions');
  });

  it('renders empty state cleanly when no commercial submissions exist', () => {
    const state = getCommercialCardViewState({
      isLoading: false,
      isError: false,
      error: null,
      data: {
        totalSubmissions: 0,
        pendingCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
        submissions: [],
      },
    });

    expect(state.value).toBe('0');
    expect(state.subtitle).toBe('No commercial submissions yet');
    expect(state.employeeSummaryText).toBe('No submissions');
    expect(state.errorMessage).toBeNull();
  });

  it('maps pending, approved, and total counts when submissions exist', () => {
    const state = getCommercialCardViewState({
      isLoading: false,
      isError: false,
      error: null,
      data: {
        totalSubmissions: 5,
        pendingCount: 2,
        approvedCount: 2,
        rejectedCount: 1,
        submissions: [],
      },
    });

    expect(state.value).toBe('2');
    expect(state.subtitle).toBe('5 total submissions');
    expect(state.employeeSummaryText).toBe('2 pending · 2 approved');
    expect(state.tone).toBe('warning');
    expect(state.errorMessage).toBeNull();
  });

  it('displays Active Timer section across all roles while keeping My Commercial Submissions excluded for director (Priority 3)', () => {
    expect(dashboardPageSource).not.toContain('{isEmployee ? (\n        <Card>\n          <CardHeader>\n            <CardTitle className="text-base">Active Timer');
    expect(dashboardPageSource).toContain("isDirector ? 'Active Timer' : 'Active Timer & Submissions'");
    expect(dashboardPageSource).toContain('{!isDirector ? (');
  });
});
