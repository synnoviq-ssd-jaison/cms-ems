import type { UserProfile } from '@/modules/auth'
import type { AttendanceRecord } from '@/modules/attendance/types/director-board.types'

export type AttendanceViewer =
  | Pick<UserProfile, 'id' | 'role' | 'department' | 'is_active'>
  | null
  | undefined

export interface AttendanceTargetEmployee {
  id: string
  department?: string | null
}

export type AttendanceScope =
  | { mode: 'all' }
  | { mode: 'department'; department: string }
  | { mode: 'none' }

function normalizeDepartment(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase()
}

/**
 * Confirmed team Live Attendance Board access (read-only).
 *
 * - Allowed for active `director`, `system_manager`, and `dept_lead`.
 * - Denied for `employee`, inactive users, and unauthenticated users.
 *
 * NOTE: Current backend RLS permits all three leadership roles to read all
 * attendance records. Department-level scoping for `dept_lead` is enforced
 * client-side/at the service boundary here, NOT as a substitute for backend RLS.
 */
export function canAccessTeamAttendanceBoard(viewer: AttendanceViewer): boolean {
  if (!viewer || !viewer.is_active) {
    return false
  }
  return (
    viewer.role === 'director' ||
    viewer.role === 'system_manager' ||
    viewer.role === 'dept_lead'
  )
}

/**
 * Resolves the department scope for team attendance queries and KPI counts.
 *
 * If a `dept_lead` has a missing or blank department, this fails closed
 * (`mode: 'none'`) rather than granting access to all departments.
 */
export function resolveTeamAttendanceScope(viewer: AttendanceViewer): AttendanceScope {
  if (!viewer || !viewer.is_active) {
    return { mode: 'none' }
  }
  if (viewer.role === 'director' || viewer.role === 'system_manager') {
    return { mode: 'all' }
  }
  if (viewer.role === 'dept_lead') {
    const department = viewer.department?.trim() ?? ''
    if (!department) {
      return { mode: 'none' }
    }
    return { mode: 'department', department }
  }
  return { mode: 'none' }
}

/**
 * Confirmed individual employee attendance profile access (read-only).
 *
 * - `director` / `system_manager`: all employees.
 * - `dept_lead`: own department and self (fails closed if either department is missing).
 * - `employee`: self only (matched strictly by verified user ID).
 */
export function canViewEmployeeAttendance(
  viewer: AttendanceViewer,
  targetEmployee: AttendanceTargetEmployee | null | undefined,
): boolean {
  if (!viewer || !viewer.is_active || !targetEmployee?.id?.trim()) {
    return false
  }
  if (viewer.role === 'director' || viewer.role === 'system_manager') {
    return true
  }
  if (viewer.id === targetEmployee.id) {
    return true
  }
  if (viewer.role === 'dept_lead') {
    const viewerDept = normalizeDepartment(viewer.department)
    const targetDept = normalizeDepartment(targetEmployee.department)
    if (!viewerDept || !targetDept) {
      return false
    }
    return viewerDept === targetDept
  }
  return false
}

export function scopeAttendanceRecords(
  records: readonly AttendanceRecord[],
  scope: AttendanceScope,
): AttendanceRecord[] {
  if (scope.mode === 'all') {
    return [...records]
  }
  if (scope.mode === 'department') {
    const normalizedTarget = normalizeDepartment(scope.department)
    if (!normalizedTarget) {
      return []
    }
    return records.filter(
      (record) => normalizeDepartment(record.department) === normalizedTarget,
    )
  }
  return []
}

export function scopeAttendanceRecordsForViewer(
  records: readonly AttendanceRecord[],
  viewer: AttendanceViewer,
): AttendanceRecord[] {
  return scopeAttendanceRecords(records, resolveTeamAttendanceScope(viewer))
}

export function buildAttendanceScopeKey(scope: AttendanceScope): string {
  if (scope.mode === 'all') {
    return 'all'
  }
  if (scope.mode === 'department') {
    return `dept:${normalizeDepartment(scope.department)}`
  }
  return 'none'
}
