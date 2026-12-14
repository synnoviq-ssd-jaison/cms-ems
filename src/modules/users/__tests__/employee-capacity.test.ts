import { describe, expect, it } from 'vitest'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import type { TimeLogRecord } from '@/modules/time-logs/services/time-logs.service'
import {
  calculateEmployeeCapacity,
  countApprovedLeaveDays,
} from '@/modules/users/services/employee-capacity.service'

describe('employee capacity & availability', () => {
  it('deduplicates overlapping approved leaves and ignores pending/rejected leaves', () => {
    const leaves: LeaveRecord[] = [
      {
        id: 'l-1',
        user_id: 'u-1',
        start_date: '2026-12-14',
        end_date: '2026-12-16',
        leave_type: 'annual',
        status: 'approved',
        approved_by: 'dir-1',
        deleted_at: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'l-2',
        user_id: 'u-1',
        start_date: '2026-12-15',
        end_date: '2026-12-17',
        leave_type: 'annual',
        status: 'approved',
        approved_by: 'dir-1',
        deleted_at: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'l-3',
        user_id: 'u-1',
        start_date: '2026-12-18',
        end_date: '2026-12-18',
        leave_type: 'sick',
        status: 'pending',
        approved_by: null,
        deleted_at: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ]

    expect(countApprovedLeaveDays(leaves, '2026-12-14', '2026-12-20')).toBe(4)
  })

  it('calculates capacity, workload, recorded hours, and inactive eligibility', () => {
    const tasks = [
      { est_hours: 10, status: 'in_progress', deleted_at: null },
      { est_hours: 6, status: 'done', deleted_at: null },
    ] as TaskRecord[]

    const timeLogs = [
      { hours_spent: 4.5, ended_at: '2026-12-14T10:00:00Z', deleted_at: null },
    ] as TimeLogRecord[]

    const activeSummary = calculateEmployeeCapacity({
      dailyCapacityHrs: 8,
      isActive: true,
      leaves: [],
      tasks,
      timeLogs,
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })

    expect(activeSummary).toEqual({
      dailyCapacityHrs: 8,
      normalCapacityHours: 40,
      approvedLeaveDays: 0,
      leaveAdjustedCapacityHours: 40,
      assignedWorkloadHours: 10,
      recordedWorkingHours: 4.5,
      remainingCapacityHours: 30,
      availabilityStatus: 'available',
      eligibleForNewTasks: true,
    })

    const inactiveSummary = calculateEmployeeCapacity({
      dailyCapacityHrs: 8,
      isActive: false,
      leaves: [],
      tasks,
      timeLogs,
      workingDays: 5,
      rangeStart: '2026-12-14',
      rangeEnd: '2026-12-18',
    })

    expect(inactiveSummary.availabilityStatus).toBe('inactive')
    expect(inactiveSummary.eligibleForNewTasks).toBe(false)
  })
})
