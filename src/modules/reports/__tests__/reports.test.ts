import { describe, expect, it } from 'vitest';
import { reportFiltersSchema } from '@/modules/reports/schemas/reports.schemas';
import {
  computeCapacityLeaveReport,
  computeCommercialReport,
  computeCrmReport,
  computeProjectReport,
  computeTaskReport,
  computeTimeLogReport,
  getAuthorizedReportCategories,
} from '@/modules/reports/services/reports.service';
import reportsServiceSource from '@/modules/reports/services/reports.service.ts?raw';
import reportsPageSource from '@/modules/reports/pages/ReportsPage.tsx?raw';
import {
  buildCapacityLeaveCsvRows,
  buildCsvContent,
  buildTimeLogCsvRows,
  CAPACITY_MINUTES_PER_EMPLOYEE,
  computeDailyCapacityMinutes,
  countCompanyWorkingDays,
  formatDailyCapacityFromEmployees,
  formatKolkataBusinessDate,
  formatMinutesAsHoursMinutes,
  getKolkataDateBounds,
  getKolkataTodayString,
  isCompanyWorkingDay,
  isDateInRange,
  safePercentage,
  sanitizeCsvCell,
  toKolkataDateString,
} from '@/modules/reports/utils/reports.utils';

describe('reports schemas, utils, and calculations', () => {
  it('validates custom date range ordering', () => {
    const valid = reportFiltersSchema.safeParse({
      preset: 'custom',
      startDate: '2026-12-01',
      endDate: '2026-12-14',
    });
    expect(valid.success).toBe(true);

    const invalid = reportFiltersSchema.safeParse({
      preset: 'custom',
      startDate: '2026-12-14',
      endDate: '2026-12-01',
    });
    expect(invalid.success).toBe(false);
  });

  it('handles zero denominators safely', () => {
    expect(safePercentage(5, 0)).toBe(0);
    expect(safePercentage(0, 0)).toBe(0);
    expect(safePercentage(1, 4)).toBe(25);
  });

  it('prevents CSV formula injection', () => {
    expect(sanitizeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-10')).toBe("'-10");
    expect(sanitizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    const csv = buildCsvContent(['Name', 'Formula'], [['Alice', '=1+1']]);
    expect(csv).toBe("Name,Formula\r\nAlice,'=1+1");
  });

  it('enforces role-based report category visibility', () => {
    expect(getAuthorizedReportCategories('director')).toContain('finance');
    expect(getAuthorizedReportCategories('system_manager')).not.toContain('finance');
    expect(getAuthorizedReportCategories('dept_lead')).not.toContain('finance');
    expect(getAuthorizedReportCategories('employee')).not.toContain('finance');
    expect(getAuthorizedReportCategories('employee')).not.toContain('crm');
  });

  it('computes CRM conversion rate and follow-up counts', () => {
    const report = computeCrmReport(
      [{ id: 'c1' } as never],
      [
        {
          id: 'l1',
          stage: 'won',
          source: 'referral',
          follow_up_date: null,
          created_at: '2026-12-10T00:00:00Z',
        } as never,
        {
          id: 'l2',
          stage: 'lost',
          source: 'website',
          next_followup_at: null,
          created_at: '2026-12-10T00:00:00Z',
        } as never,
        {
          id: 'l3',
          stage: 'contacted',
          source: 'website',
          next_followup_at: '2026-12-05',
          created_at: '2026-12-10T00:00:00Z',
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-31' },
      '2026-12-14',
    );

    expect(report.totalActiveClients).toBe(1);
    expect(report.totalLeads).toBe(3);
    expect(report.wonLeads).toBe(1);
    expect(report.lostLeads).toBe(1);
    expect(report.conversionRate).toBe(33.3);
    expect(report.overdueFollowUps).toBe(1);
  });

  it('computes project, task, time log, leave, and commercial summaries', () => {
    const projectReport = computeProjectReport(
      [
        { id: 'p1', status: 'active', target_end: '2026-12-01' } as never,
        { id: 'p2', status: 'completed', target_end: '2026-12-01' } as never,
      ],
      { preset: 'month' },
      '2026-12-14',
    );
    expect(projectReport.totalProjects).toBe(2);
    expect(projectReport.overdueProjects).toBe(1);

    const taskReport = computeTaskReport(
      [
        { id: 't1', status: 'done', due_date: '2026-12-01', assignee_id: 'u1' } as never,
        { id: 't2', status: 'todo', due_date: '2026-12-01', assignee_id: 'u1' } as never,
      ],
      { preset: 'month' },
      '2026-12-14',
    );
    expect(taskReport.completionRate).toBe(50);
    expect(taskReport.overdueTasks).toBe(1);

    const timeReport = computeTimeLogReport(
      [
        {
          id: 'tl1',
          user_id: 'u1',
          started_at: '2026-12-10T09:00:00Z',
          ended_at: '2026-12-10T11:00:00Z',
          verified_at: '2026-12-10T12:00:00Z',
        } as never,
        {
          id: 'tl2',
          user_id: 'u1',
          started_at: '2026-12-10T12:00:00Z',
          ended_at: null,
          verified_at: null,
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-31' },
    );
    expect(timeReport.totalRecordedHours).toBe(2);
    expect(timeReport.verifiedHours).toBe(2);
    expect(timeReport.activeTimersExcluded).toBe(1);

    const leaveReport = computeCapacityLeaveReport(
      [{ id: 'u1', department: 'Engineering', is_active: true, daily_capacity_hrs: 8 } as never],
      [
        {
          id: 'lv1',
          user_id: 'u1',
          status: 'pending',
          start_date: '2026-12-10',
          end_date: '2026-12-11',
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-31' },
    );
    expect(leaveReport.activeEmployees).toBe(1);
    expect(leaveReport.pendingLeaves).toBe(1);

    const commercialReport = computeCommercialReport(
      [{ id: 'c1', status: 'approved', saved_at: '2026-12-10T00:00:00Z', project_id: null } as never],
      { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-31' },
    );
    expect(commercialReport.approvedCount).toBe(1);
  });

  it('escapes commas, quotes, and multiline values in CSV output', () => {
    const csv = buildCsvContent(
      ['Title', 'Notes'],
      [['ACME, Inc.', 'Line 1\n"Quoted"']],
    );
    expect(csv).toBe('Title,Notes\r\n"ACME, Inc.","Line 1\n""Quoted"""');
  });

  it('handles empty datasets across all report calculators without NaN', () => {
    const emptyFilters = { preset: 'month' as const };
    const crm = computeCrmReport([], [], emptyFilters, '2026-12-15');
    expect(crm.conversionRate).toBe(0);
    expect(crm.totalLeads).toBe(0);

    const proj = computeProjectReport([], emptyFilters, '2026-12-15');
    expect(proj.totalProjects).toBe(0);

    const tasks = computeTaskReport([], emptyFilters, '2026-12-15');
    expect(tasks.completionRate).toBe(0);

    const logs = computeTimeLogReport([], emptyFilters);
    expect(logs.totalRecordedHours).toBe(0);

    const cap = computeCapacityLeaveReport([], [], emptyFilters);
    expect(cap.activeEmployees).toBe(0);

    const comm = computeCommercialReport([], emptyFilters);
    expect(comm.totalSubmissions).toBe(0);
  });

  it('computes Asia/Kolkata date correctly between 00:00 and 05:30 IST', () => {
    const utcLateNight = new Date('2026-12-15T19:00:00Z');
    expect(getKolkataTodayString(utcLateNight)).toBe('2026-12-16');
  });

  it('computes Asia/Kolkata week bounds accurately across Sunday, Monday, and IST midnight', () => {
    // Monday 2026-12-14 00:00 IST
    expect(
      getKolkataDateBounds('week', undefined, undefined, new Date('2026-12-13T18:30:00Z')),
    ).toEqual({ startDate: '2026-12-14', endDate: '2026-12-14' });

    // Tuesday 2026-12-15 00:00 IST
    expect(
      getKolkataDateBounds('week', undefined, undefined, new Date('2026-12-14T18:30:00Z')),
    ).toEqual({ startDate: '2026-12-14', endDate: '2026-12-15' });

    // Sunday 2026-12-20 23:59 IST
    expect(
      getKolkataDateBounds('week', undefined, undefined, new Date('2026-12-20T18:29:59Z')),
    ).toEqual({ startDate: '2026-12-14', endDate: '2026-12-20' });
  });

  it('enforces Monday-Saturday working days and Asia/Kolkata timestamp boundaries (DEF-EMS-05 & DEF-EMS-09)', () => {
    expect(isCompanyWorkingDay('2026-12-14')).toBe(true); // Monday
    expect(isCompanyWorkingDay('2026-12-19')).toBe(true); // Saturday
    expect(isCompanyWorkingDay('2026-12-20')).toBe(false); // Sunday

    // Month boundary: Sat Nov 28 .. Wed Dec 2 (excludes Sun Nov 29) -> 4 working days
    expect(countCompanyWorkingDays('2026-11-28', '2026-12-02')).toBe(4);
    // Year boundary: Sat Dec 26 2026 .. Mon Jan 4 2027 (excludes Sun Dec 27 & Sun Jan 3) -> 8 working days
    expect(countCompanyWorkingDays('2026-12-26', '2027-01-04')).toBe(8);

    // 2026-12-14T19:00:00Z === 2026-12-15 00:30:00 IST
    expect(formatKolkataBusinessDate('2026-12-14T19:00:00Z')).toBe('2026-12-15');
    expect(isDateInRange('2026-12-14T19:00:00Z', '2026-12-15', '2026-12-15')).toBe(true);
    expect(isDateInRange('2026-12-14T19:00:00Z', '2026-12-14', '2026-12-14')).toBe(false);
  });

  it('filters capacity/leave reports case-insensitively by department, uses directory lookup for non-directors, and exports readable CSV labels (Priority 3)', () => {
    const cap = computeCapacityLeaveReport(
      [
        { id: 'u1', department: 'Engineering', daily_capacity_hrs: 8, is_active: true } as never,
        { id: 'u2', department: 'Design', daily_capacity_hrs: 6, is_active: true } as never,
      ],
      [
        {
          id: 'l1',
          user_id: 'u1',
          leave_type: 'annual',
          status: 'approved',
          start_date: '2026-12-15',
          end_date: '2026-12-15',
        } as never,
        {
          id: 'l2',
          user_id: 'u2',
          leave_type: 'sick',
          status: 'pending',
          start_date: '2026-12-15',
          end_date: '2026-12-15',
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-31', department: ' engineering ' },
    );

    expect(cap.activeEmployees).toBe(1);
    expect(cap.totalDailyCapacityHours).toBe(8);
    expect(cap.approvedLeaves).toBe(1);
    expect(cap.pendingLeaves).toBe(0);

    expect(reportsServiceSource).toContain('listDirectoryEmployees()');
    expect(reportsServiceSource).not.toContain('Promise.resolve([])');

    const employeesById = new Map([['u1', { full_name: 'Alice Synthetic', department: 'Engineering' }]]);
    const tasksById = new Map([['t1', { title: 'Audit QA' }]]);
    expect(
      buildTimeLogCsvRows(
        [
          {
            id: 'log-1',
            user_id: 'u1',
            task_id: 't1',
            started_at: '2026-12-15T04:00:00Z',
            ended_at: '2026-12-15T06:00:00Z',
            hours_spent: 2,
            is_billable: true,
            verified_at: null,
          },
        ],
        employeesById,
        tasksById,
      ),
    ).toEqual([
      ['log-1', 'Alice Synthetic', 'Audit QA', '2026-12-15T04:00:00Z', '2026-12-15T06:00:00Z', 2, 'Yes', ''],
    ]);

    expect(
      buildCapacityLeaveCsvRows(
        [
          {
            id: 'lv-1',
            user_id: 'u1',
            leave_type: 'annual',
            status: 'approved',
            start_date: '2026-12-15',
            end_date: '2026-12-15',
          },
        ],
        employeesById,
      ),
    ).toEqual([
      [
        'LV-22C699',
        'Alice Synthetic',
        'EMP-2CVF49',
        'N/A',
        'Engineering',
        'annual',
        'approved',
        '2026-12-15',
        '2026-12-15',
        'N/A',
        'N/A',
        'N/A',
      ],
    ]);
  });

  it('normalizes UTC timestamps into Asia/Kolkata dates for CRM follow-ups and date ranges', () => {
    expect(toKolkataDateString('2026-12-15T20:00:00Z')).toBe('2026-12-16');
    expect(isDateInRange('2026-12-15T20:00:00Z', '2026-12-16', '2026-12-16')).toBe(true);
    expect(isDateInRange('2026-12-15T20:00:00Z', '2026-12-15', '2026-12-15')).toBe(false);

    const crm = computeCrmReport(
      [
        { id: 'c-active', isArchived: false } as never,
        { id: 'c-archived', isArchived: true } as never,
      ],
      [
        {
          id: 'l-ist-today',
          stage: 'qualified',
          source: 'Referral',
          next_followup_at: '2026-12-15T20:00:00Z',
          deleted_at: null,
          created_at: '2026-12-15T20:00:00Z',
        } as never,
        {
          id: 'l-deleted',
          stage: 'won',
          source: 'Referral',
          next_followup_at: null,
          deleted_at: '2026-12-16T01:00:00Z',
          created_at: '2026-12-16T00:00:00Z',
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-16', endDate: '2026-12-16' },
      '2026-12-16',
    );
    expect(crm.totalActiveClients).toBe(1);
    expect(crm.totalLeads).toBe(1);
    expect(crm.dueTodayFollowUps).toBe(1);
    expect(crm.overdueFollowUps).toBe(0);
  });

  it('excludes cancelled and soft-deleted projects from overdueProjects and handles spanning leaves', () => {
    const projects = computeProjectReport(
      [
        { id: 'p-active-late', status: 'active', target_end: '2026-12-10', deleted_at: null } as never,
        { id: 'p-cancelled-late', status: 'cancelled', target_end: '2026-12-10', deleted_at: null } as never,
        { id: 'p-deleted-late', status: 'active', target_end: '2026-12-10', deleted_at: '2026-12-11T00:00:00Z' } as never,
      ],
      { preset: 'month' },
      '2026-12-16',
    );
    expect(projects.totalProjects).toBe(2);
    expect(projects.overdueProjects).toBe(1);

    const leaves = computeCapacityLeaveReport(
      [],
      [
        {
          id: 'lv-spanning',
          user_id: 'u1',
          status: 'approved',
          start_date: '2026-11-28',
          end_date: '2026-12-20',
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-14', endDate: '2026-12-16' },
    );
    expect(leaves.approvedLeaves).toBe(1);
  });

  it('prevents inverted custom date bounds and rejects invalid calendar dates in reportFiltersSchema', () => {
    const now = new Date('2026-12-16T10:00:00+05:30');
    const partialFuture = getKolkataDateBounds('custom', '2026-12-20', undefined, now);
    expect(partialFuture.startDate <= partialFuture.endDate).toBe(true);

    const partialPast = getKolkataDateBounds('custom', undefined, '2026-12-01', now);
    expect(partialPast.startDate <= partialPast.endDate).toBe(true);

    expect(
      reportFiltersSchema.safeParse({
        preset: 'custom',
        startDate: '2026-02-29',
        endDate: '2026-03-05',
      }).success,
    ).toBe(false);
  });

  it('prepends UTF-8 BOM to exported CSV blobs for spreadsheet encoding compatibility', () => {
    expect(reportsPageSource).toContain("new Blob([`\\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })");
  });

  it('computes and formats Daily Capacity using exact integer minutes (490 mins per active employee)', () => {
    expect(CAPACITY_MINUTES_PER_EMPLOYEE).toBe(490);
    expect(computeDailyCapacityMinutes(0)).toBe(0);
    expect(computeDailyCapacityMinutes(1)).toBe(490);
    expect(computeDailyCapacityMinutes(7)).toBe(3430);

    expect(formatMinutesAsHoursMinutes(0)).toBe('0:00 hrs');
    expect(formatDailyCapacityFromEmployees(1)).toBe('8:10 hrs');
    expect(formatDailyCapacityFromEmployees(6)).toBe('49:00 hrs');
    expect(formatDailyCapacityFromEmployees(7)).toBe('57:10 hrs');
    expect(formatDailyCapacityFromEmployees(8)).toBe('65:20 hrs');

    const sevenEmployees = Array.from({ length: 7 }, (_, i) => ({
      id: `emp-${i}`,
      department: 'Engineering',
      is_active: true,
      daily_capacity_hrs: i === 0 ? 8 : 8.17,
    })) as never[];
    const cap = computeCapacityLeaveReport(sevenEmployees, [], { preset: 'month' });
    expect(cap.activeEmployees).toBe(7);
    expect(cap.totalDailyCapacityMinutes).toBe(3430);
    expect(formatMinutesAsHoursMinutes(cap.totalDailyCapacityMinutes)).toBe('57:10 hrs');
  });

  it('includes full-month and full-week upcoming leaves in Capacity & Leaves report', () => {
    const today = getKolkataTodayString();
    const [y, m] = today.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const currentMonthEnd = `${today.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;
    const cap = computeCapacityLeaveReport(
      [{ id: 'u1', department: 'Engineering', is_active: true, daily_capacity_hrs: 8 } as never],
      [
        {
          id: 'lv-future-month',
          user_id: 'u1',
          leave_type: 'casual',
          status: 'approved',
          start_date: currentMonthEnd,
          end_date: currentMonthEnd,
        } as never,
      ],
      { preset: 'month' },
    );
    expect(cap.approvedLeaves).toBe(1);
    expect(cap.leaves).toHaveLength(1);
  });
});
