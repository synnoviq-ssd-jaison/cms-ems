import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/modules/auth'
import {
  UsersModuleError,
  type Department,
  type EmployeeFilters,
  type EmployeeRecord,
  type InviteEmployeeInput,
  type SetUserRoleInput,
  type UpdateEmployeeInput,
} from '@/modules/users/types/users.types'

export function assertDirectorAccess(actorRole: UserRole | undefined | null): void {
  if (actorRole !== 'director') {
    throw new UsersModuleError('FORBIDDEN', 'Only directors can perform user management operations.')
  }
}

export async function listDepartments(): Promise<Department[]> {
  const { data, error } = await supabase.from('departments').select('id, name').order('name')
  if (error) {
    throw new UsersModuleError('RPC_ERROR', error.message)
  }
  return (data ?? []) as Department[]
}

export async function listEmployees(
  actorRole: UserRole | undefined | null,
  filters: EmployeeFilters = {},
): Promise<EmployeeRecord[]> {
  assertDirectorAccess(actorRole)

  let query = supabase
    .from('users')
    .select('id, email, full_name, role, department_id, daily_capacity_hours, is_active, created_at, updated_at')
    .order('full_name')

  if (filters.departmentId && filters.departmentId !== 'all') {
    query = query.eq('department_id', filters.departmentId)
  }

  if (filters.status === 'active') {
    query = query.eq('is_active', true)
  } else if (filters.status === 'inactive') {
    query = query.eq('is_active', false)
  }

  const { data, error } = await query
  if (error) {
    throw new UsersModuleError('RPC_ERROR', error.message)
  }

  const records = (data ?? []) as EmployeeRecord[]
  const search = filters.search?.trim().toLowerCase()
  if (!search) {
    return records
  }

  return records.filter(
    (item) =>
      item.full_name.toLowerCase().includes(search) || item.email.toLowerCase().includes(search),
  )
}

export async function inviteEmployee(
  actorRole: UserRole | undefined | null,
  input: InviteEmployeeInput,
): Promise<{ userId: string }> {
  assertDirectorAccess(actorRole)

  const endpoint =
    (import.meta.env.VITE_ADMIN_INVITE_ENDPOINT as string | undefined) ?? '/api/admin/users/invite'

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      email: input.email.trim(),
      full_name: input.full_name.trim(),
      role: input.role,
      department_id: input.department_id,
      daily_capacity_hours: input.daily_capacity_hours,
    }),
  })

  if (!response.ok) {
    const message = await response.text()
    throw new UsersModuleError('INVITE_ERROR', message || 'Failed to invite employee.')
  }

  const payload = (await response.json()) as { userId: string }

  const { error: rpcError } = await supabase.rpc('create_user_profile', {
    p_user_id: payload.userId,
    p_email: input.email.trim(),
    p_full_name: input.full_name.trim(),
    p_role: input.role,
    p_department_id: input.department_id,
    p_daily_capacity_hours: input.daily_capacity_hours,
  })

  if (rpcError) {
    throw new UsersModuleError('RPC_ERROR', rpcError.message)
  }

  return { userId: payload.userId }
}

export async function updateEmployeeProfile(
  actorRole: UserRole | undefined | null,
  input: UpdateEmployeeInput,
): Promise<void> {
  assertDirectorAccess(actorRole)

  const { error } = await supabase.rpc('update_user_profile', {
    p_user_id: input.id,
    p_full_name: input.full_name.trim(),
    p_department_id: input.department_id,
    p_daily_capacity_hours: input.daily_capacity_hours,
    p_is_active: input.is_active,
  })

  if (error) {
    throw new UsersModuleError('RPC_ERROR', error.message)
  }
}

export async function setUserRole(
  actorRole: UserRole | undefined | null,
  input: SetUserRoleInput,
): Promise<void> {
  assertDirectorAccess(actorRole)

  const { error } = await supabase.rpc('set_user_role', {
    p_user_id: input.userId,
    p_role: input.role,
  })

  if (error) {
    throw new UsersModuleError('RPC_ERROR', error.message)
  }
}

export async function toggleEmployeeActive(
  actorRole: UserRole | undefined | null,
  employee: EmployeeRecord,
  isActive: boolean,
): Promise<void> {
  await updateEmployeeProfile(actorRole, {
    id: employee.id,
    full_name: employee.full_name,
    department_id: employee.department_id,
    daily_capacity_hours: employee.daily_capacity_hours,
    is_active: isActive,
  })
}
