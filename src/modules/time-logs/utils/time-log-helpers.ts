import type { UserRole } from '@/modules/auth'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import type { TimeLogRecord } from '@/modules/time-logs/services/time-logs.service'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

const VERIFIER_ROLES = new Set<UserRole>(['director', 'system_manager', 'dept_lead'])

export function isSelfTimeLog(
  viewerId: string | null | undefined,
  log: Pick<TimeLogRecord, 'user_id'>,
): boolean {
  return Boolean(viewerId && viewerId === log.user_id)
}

export function canVerifyTimeLog(
  viewer: { id: string; role: UserRole } | null | undefined,
  log: Pick<TimeLogRecord, 'user_id' | 'ended_at' | 'verified_at' | 'deleted_at'>,
): boolean {
  if (!viewer || !VERIFIER_ROLES.has(viewer.role)) {
    return false
  }
  if (log.deleted_at !== null || !log.ended_at || Boolean(log.verified_at)) {
    return false
  }
  // Reviewers cannot self-verify their own time logs.
  return viewer.id !== log.user_id
}

export function canStartTimerForTask(
  task: Pick<TaskRecord, 'status' | 'deleted_at'> | null | undefined,
  hasActiveTimer: boolean,
): boolean {
  if (!task || hasActiveTimer || task.deleted_at !== null) {
    return false
  }
  return task.status !== 'done'
}

export function resolveEmployeeDisplayName(
  userId: string,
  employeesById: ReadonlyMap<string, Pick<EmployeeRecord, 'full_name'>>,
): string {
  return employeesById.get(userId)?.full_name ?? userId
}

export function resolveTaskDisplayTitle(
  taskId: string,
  tasksById: ReadonlyMap<string, Pick<TaskRecord, 'title'>>,
): string {
  return tasksById.get(taskId)?.title ?? taskId
}

export function filterTimeLogsBySearch(
  logs: readonly TimeLogRecord[],
  options: {
    search?: string
    employeesById?: ReadonlyMap<string, Pick<EmployeeRecord, 'full_name' | 'department'>>
    tasksById?: ReadonlyMap<string, Pick<TaskRecord, 'title'>>
  },
): TimeLogRecord[] {
  const term = options.search?.trim().toLowerCase()
  if (!term) {
    return [...logs]
  }

  return logs.filter((log) => {
    const employee = options.employeesById?.get(log.user_id)
    const task = options.tasksById?.get(log.task_id)
    return (
      log.log_date.toLowerCase().includes(term) ||
      log.task_id.toLowerCase().includes(term) ||
      log.user_id.toLowerCase().includes(term) ||
      (task?.title ?? '').toLowerCase().includes(term) ||
      (employee?.full_name ?? '').toLowerCase().includes(term) ||
      (employee?.department ?? '').toLowerCase().includes(term) ||
      (log.work_note ?? '').toLowerCase().includes(term)
    )
  })
}
