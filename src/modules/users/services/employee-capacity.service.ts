import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/modules/auth'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import type { TimeLogRecord } from '@/modules/time-logs/services/time-logs.service'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

export interface DirectoryFilters {
  search?: string
  department?: string
  role?: 'all' | UserRole
  status?: 'all' | 'active' | 'inactive'
}

export type AvailabilityStatus = 'inactive' | 'on_leave' | 'available' | 'at_capacity'

export interface EmployeeCapacitySummary {
  dailyCapacityHrs: number
  normalCapacityHours: number
  approvedLeaveDays: number
  leaveAdjustedCapacityHours: number
  assignedWorkloadHours: number
  recordedWorkingHours: number
  remainingCapacityHours: number
  availabilityStatus: AvailabilityStatus
  eligibleForNewTasks: boolean
}

const USER_DIRECTORY_COLUMNS =
  'id, email, full_name, role, department, daily_capacity_hrs, is_active, gender_category, created_at, updated_at'

export interface UserAttributionEntry {
  id: string
  full_name: string
  role: UserRole | string
  department: string
  is_active: boolean
}

export async function listUserAttributionDirectory(): Promise<UserAttributionEntry[]> {
  const { data: rpcData, error: rpcError } = await supabase.rpc('list_user_attribution_directory')
  if (!rpcError && Array.isArray(rpcData)) {
    return rpcData as UserAttributionEntry[]
  }

  const { data, error } = await supabase
    .from('users')
    .select('id, full_name, role, department, is_active')
    .order('full_name', { ascending: true })

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []) as UserAttributionEntry[]
}

export async function listDirectoryEmployees(
  filters: DirectoryFilters = {},
): Promise<EmployeeRecord[]> {
  let query = supabase
    .from('users')
    .select(USER_DIRECTORY_COLUMNS)
    .order('full_name', { ascending: true })

  if (filters.department && filters.department !== 'all') {
    query = query.eq('department', filters.department)
  }
  if (filters.role && filters.role !== 'all') {
    query = query.eq('role', filters.role)
  }
  if (filters.status === 'active') {
    query = query.eq('is_active', true)
  } else if (filters.status === 'inactive') {
    query = query.eq('is_active', false)
  }

  const { data, error } = await query
  if (error) {
    throw new Error(error.message)
  }

  const records = (data ?? []) as EmployeeRecord[]
  const search = filters.search?.trim().toLowerCase()
  if (!search) {
    return records
  }

  return records.filter(
    (item) =>
      item.full_name.toLowerCase().includes(search) ||
      item.email.toLowerCase().includes(search),
  )
}

export async function getDirectoryEmployeeById(id: string): Promise<EmployeeRecord> {
  const { data, error } = await supabase
    .from('users')
    .select(USER_DIRECTORY_COLUMNS)
    .eq('id', id)
    .single()

  if (error || !data) {
    throw new Error(error?.message ?? 'Employee profile not found.')
  }

  return data as EmployeeRecord
}

export function countApprovedLeaveDays(
  leaves: LeaveRecord[],
  rangeStart: string,
  rangeEnd: string,
): number {
  const uniqueDays = new Set<string>()
  const startBound = new Date(`${rangeStart}T00:00:00Z`).getTime()
  const endBound = new Date(`${rangeEnd}T00:00:00Z`).getTime()

  for (const leave of leaves) {
    if (leave.status !== 'approved' || leave.deleted_at !== null) {
      continue
    }
    const leaveStart = Math.max(
      startBound,
      new Date(`${leave.start_date}T00:00:00Z`).getTime(),
    )
    const leaveEnd = Math.min(
      endBound,
      new Date(`${leave.end_date}T00:00:00Z`).getTime(),
    )
    for (let ts = leaveStart; ts <= leaveEnd; ts += 24 * 60 * 60 * 1000) {
      // Only Monday-Saturday working days deduct from capacity; Sunday is non-working.
      if (new Date(ts).getUTCDay() !== 0) {
        uniqueDays.add(new Date(ts).toISOString().slice(0, 10))
      }
    }
  }

  return uniqueDays.size
}

export function calculateEmployeeCapacity(params: {
  dailyCapacityHrs: number
  isActive: boolean
  leaves: LeaveRecord[]
  tasks: TaskRecord[]
  timeLogs: TimeLogRecord[]
  workingDays: number
  rangeStart: string
  rangeEnd: string
}): EmployeeCapacitySummary {
  const normalCapacityHours = Number((params.dailyCapacityHrs * params.workingDays).toFixed(2))
  const approvedLeaveDays = countApprovedLeaveDays(
    params.leaves,
    params.rangeStart,
    params.rangeEnd,
  )
  const leaveAdjustedCapacityHours = Number(
    Math.max(0, (params.workingDays - approvedLeaveDays) * params.dailyCapacityHrs).toFixed(2),
  )

  const assignedWorkloadHours = Number(
    params.tasks
      .filter((t) => t.deleted_at === null && t.status !== 'done')
      .reduce((sum, t) => sum + Number(t.est_hours || 0), 0)
      .toFixed(2),
  )

  const recordedWorkingHours = Number(
    params.timeLogs
      .filter((l) => l.deleted_at === null && l.ended_at !== null && l.hours_spent !== null)
      .reduce((sum, l) => sum + Number(l.hours_spent || 0), 0)
      .toFixed(2),
  )

  const remainingCapacityHours = Number(
    Math.max(0, leaveAdjustedCapacityHours - assignedWorkloadHours).toFixed(2),
  )

  let availabilityStatus: AvailabilityStatus = 'available'
  if (!params.isActive) {
    availabilityStatus = 'inactive'
  } else if (leaveAdjustedCapacityHours === 0 && approvedLeaveDays > 0) {
    availabilityStatus = 'on_leave'
  } else if (remainingCapacityHours <= 0) {
    availabilityStatus = 'at_capacity'
  }

  return {
    dailyCapacityHrs: params.dailyCapacityHrs,
    normalCapacityHours,
    approvedLeaveDays,
    leaveAdjustedCapacityHours,
    assignedWorkloadHours,
    recordedWorkingHours,
    remainingCapacityHours,
    availabilityStatus,
    // Only active employees with positive remaining capacity and not fully on leave are eligible.
    eligibleForNewTasks: availabilityStatus === 'available',
  }
}
