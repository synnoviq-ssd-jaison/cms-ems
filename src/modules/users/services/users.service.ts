import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/modules/auth'
import { requestPasswordReset } from '@/modules/auth/services/auth.service'
import {
  UsersModuleError,
  type EmployeeFilters,
  type EmployeeRecord,
  type InviteEmployeeInput,
  type SetUserRoleInput,
  type UpdateEmployeeAndRoleInput,
  type UpdateEmployeeInput,
} from '@/modules/users/types/users.types'

function mapUsersRpcError(error: { code?: string; message: string }): UsersModuleError {
  if (error.code === '42501') {
    return new UsersModuleError('FORBIDDEN', error.message)
  }
  if (error.code === '22023' || error.code === '22P02') {
    return new UsersModuleError('VALIDATION_ERROR', error.message)
  }
  return new UsersModuleError('RPC_ERROR', error.message)
}

export function assertDirectorAccess(actorRole: UserRole | undefined | null): void {
  if (actorRole !== 'director') {
    throw new UsersModuleError('FORBIDDEN', 'Only directors can perform user management operations.')
  }
}

export async function listEmployees(
  actorRole: UserRole | undefined | null,
  filters: EmployeeFilters = {},
): Promise<EmployeeRecord[]> {
  assertDirectorAccess(actorRole)

  let query = supabase
    .from('users')
    .select('id, email, full_name, role, department, daily_capacity_hrs, is_active, gender_category, created_at, updated_at')
    .order('full_name')

  if (filters.department && filters.department !== 'all') {
    query = query.eq('department', filters.department)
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

  const { data, error } = await supabase.functions.invoke<{
    user?: { id: string }
    error?: { code: string; message: string }
  }>('admin-invite-user', {
    body: {
      email: input.email.trim(),
      full_name: input.full_name.trim(),
      role: input.role,
      department: input.department.trim(),
      daily_capacity_hrs: input.daily_capacity_hrs,
      is_active: true,
      redirect_to:
        typeof window !== 'undefined' ? `${window.location.origin}/accept-invite` : undefined,
    },
  })

  if (error) {
    let detailedMessage = error.message
    const context = (error as { context?: Response }).context
    if (context && typeof context.json === 'function') {
      try {
        const body = (await context.json()) as { error?: { message?: string } }
        if (body?.error?.message) {
          detailedMessage = body.error.message
        }
      } catch {
      }
    }
    throw new UsersModuleError('INVITE_ERROR', detailedMessage)
  }

  if (!data?.user?.id) {
    throw new UsersModuleError(
      'INVITE_ERROR',
      data?.error?.message ?? 'Failed to invite employee.',
    )
  }

  if (input.gender_category) {
    const { error: genderError } = await supabase.rpc('set_user_gender_category', {
      p_target_user_id: data.user.id,
      p_gender_category: input.gender_category,
    })
    if (genderError) {
      throw new UsersModuleError('RPC_ERROR', genderError.message)
    }
  }

  return { userId: data.user.id }
}

export async function updateEmployeeProfileAndRole(
  actorRole: UserRole | undefined | null,
  input: UpdateEmployeeAndRoleInput,
): Promise<void> {
  assertDirectorAccess(actorRole)

  const hasRoleUpdate = input.role !== undefined
  const hasGenderUpdate = input.gender_category !== undefined

  const { error } = await supabase.rpc('update_user_profile_and_role', {
    p_target_user_id: input.id,
    p_full_name: input.full_name.trim(),
    p_department: input.department.trim(),
    p_daily_capacity_hrs: input.daily_capacity_hrs,
    p_is_active: input.is_active,
    p_update_role: hasRoleUpdate,
    p_role: hasRoleUpdate ? input.role : null,
    p_update_gender_category: hasGenderUpdate,
    p_gender_category: hasGenderUpdate ? (input.gender_category ?? null) : null,
  })

  if (error) {
    throw mapUsersRpcError(error)
  }
}

export async function updateEmployeeProfile(
  actorRole: UserRole | undefined | null,
  input: UpdateEmployeeInput,
): Promise<void> {
  await updateEmployeeProfileAndRole(actorRole, {
    id: input.id,
    full_name: input.full_name,
    department: input.department,
    daily_capacity_hrs: input.daily_capacity_hrs,
    is_active: input.is_active,
    ...(input.gender_category !== undefined
      ? { gender_category: input.gender_category }
      : {}),
  })
}

export async function setUserRole(
  actorRole: UserRole | undefined | null,
  input: SetUserRoleInput,
): Promise<void> {
  assertDirectorAccess(actorRole)

  const { error } = await supabase.rpc('set_user_role', {
    target: input.userId,
    new_role: input.role,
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
    department: employee.department,
    daily_capacity_hrs: employee.daily_capacity_hrs,
    is_active: isActive,
  })
}

export async function resendEmployeeInvite(
  actorRole: UserRole | undefined | null,
  email: string,
): Promise<void> {
  assertDirectorAccess(actorRole)

  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/accept-invite` : undefined

  try {
    await requestPasswordReset({ email: email.trim(), redirectTo })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to send password setup link.'
    const isRateLimited = message.toLowerCase().includes('rate limit')
    throw new UsersModuleError(
      'INVITE_ERROR',
      isRateLimited
        ? 'Email rate limit reached. Please wait a few minutes before sending another invitation email.'
        : message,
    )
  }
}
