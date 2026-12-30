import { describe, expect, it } from 'vitest'
import {
  formatUserAttribution,
  formatUserRoleLabel,
  getUserAttributionParts,
  type AttributionUser,
} from '@/lib/user-attribution'
import {
  buildCapacityLeaveCsvRows,
  buildCsvContent,
  buildTaskCsvRows,
} from '@/modules/reports/utils/reports.utils'
import { formatId, ID_PREFIXES } from '@/utils/formatId'

describe('user-attribution and CSV export columns', () => {
  const leadUser: AttributionUser & { id: string } = {
    id: '11111111-1111-4111-8111-111111111111',
    full_name: 'Ravi Kumar',
    role: 'dept_lead',
    department: 'Engineering',
  }
  const empUser: AttributionUser & { id: string } = {
    id: '22222222-2222-4222-8222-222222222222',
    full_name: 'Priya S',
    role: 'employee',
    department: 'Design',
  }
  const dirUser: AttributionUser & { id: string } = {
    id: '33333333-3333-4333-8333-333333333333',
    full_name: 'Anand M',
    role: 'director',
    department: 'Management',
  }

  const usersById = new Map<string, AttributionUser>([
    [leadUser.id, leadUser],
    [empUser.id, empUser],
    [dirUser.id, dirUser],
  ])

  it('formats user attribution with Full Name, EMP ID, and Position/Role', () => {
    expect(formatUserRoleLabel('dept_lead')).toBe('Department Lead')
    expect(formatUserRoleLabel('employee', 'UI Developer')).toBe('UI Developer')

    const parts = getUserAttributionParts(leadUser.id, usersById)
    expect(parts.name).toBe('Ravi Kumar')
    expect(parts.employeeId).toBe(formatId(leadUser.id, ID_PREFIXES.EMPLOYEE))
    expect(parts.position).toBe('Department Lead')
    expect(parts.formatted).toBe(
      `Ravi Kumar (${formatId(leadUser.id, ID_PREFIXES.EMPLOYEE)}) · Department Lead`,
    )

    expect(formatUserAttribution(null, usersById, 'N/A')).toBe('N/A')
    expect(formatUserAttribution(null, usersById, 'Pending')).toBe('Pending')
  })

  it('builds Task CSV rows with Assigned By and Assigned To Name, Employee ID, and Position', () => {
    const rows = buildTaskCsvRows(
      [
        {
          id: '44444444-4444-4444-8444-444444444444',
          short_code: 'TSK-101',
          title: 'Design "Home" Page, v2',
          status: 'in_progress',
          priority: 'high',
          due_date: '2026-12-31',
          est_hours: 4,
          assigned_by: leadUser.id,
          assignee_id: empUser.id,
        },
        {
          id: '55555555-5555-4555-8555-555555555555',
          title: 'Legacy Task',
          status: 'todo',
          priority: 'med',
          due_date: '2026-12-31',
          est_hours: 2,
          assigned_by: null,
          assignee_id: empUser.id,
        },
      ],
      usersById,
    )

    expect(rows[0]).toEqual([
      'TSK-101',
      'Design "Home" Page, v2',
      'in_progress',
      'high',
      '2026-12-31',
      4,
      'Ravi Kumar',
      formatId(leadUser.id, ID_PREFIXES.EMPLOYEE),
      'Department Lead',
      'Priya S',
      formatId(empUser.id, ID_PREFIXES.EMPLOYEE),
      'Employee',
    ])

    // Legacy task missing assigned_by falls back cleanly to N/A
    expect(rows[1]?.slice(6, 9)).toEqual(['N/A', 'N/A', 'N/A'])

    const csv = buildCsvContent(['Title'], [[rows[0]![1]]])
    expect(csv).toContain('"Design ""Home"" Page, v2"')
  })

  it('builds Leave CSV rows with Applied By and Actioned By columns including Pending fallback', () => {
    const rows = buildCapacityLeaveCsvRows(
      [
        {
          id: '66666666-6666-4666-8666-666666666666',
          short_code: 'LV-201',
          user_id: empUser.id,
          approved_by: dirUser.id,
          leave_type: 'annual',
          status: 'approved',
          start_date: '2026-12-31',
          end_date: '2027-01-01',
        },
        {
          id: '77777777-7777-4777-8777-777777777777',
          short_code: 'LV-202',
          user_id: empUser.id,
          approved_by: null,
          leave_type: 'sick',
          status: 'pending',
          start_date: '2026-12-30',
          end_date: '2026-12-30',
        },
      ],
      usersById,
    )

    expect(rows[0]).toEqual([
      'LV-201',
      'Priya S',
      formatId(empUser.id, ID_PREFIXES.EMPLOYEE),
      'Employee',
      'Design',
      'annual',
      'approved',
      '2026-12-31',
      '2027-01-01',
      'Anand M',
      formatId(dirUser.id, ID_PREFIXES.EMPLOYEE),
      'Director',
    ])

    expect(rows[1]?.slice(9, 12)).toEqual(['Pending', 'Pending', 'Pending'])
  })
})
