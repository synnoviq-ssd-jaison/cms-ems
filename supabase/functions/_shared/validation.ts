import type { UserRole } from './auth.ts'

export interface InviteUserRequest {
  email: string
  full_name: string
  role: UserRole
  department_id: string | null
  daily_capacity_hours: number
  is_active?: boolean
  redirect_to?: string
}

const VALID_ROLES: readonly UserRole[] = [
  'director',
  'system_manager',
  'dept_lead',
  'employee',
]

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function validateInviteRequest(
  payload: unknown,
): { ok: true; data: InviteUserRequest } | { ok: false; message: string } {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, message: 'Request body must be a JSON object.' }
  }

  const body = payload as Record<string, unknown>

  if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim())) {
    return { ok: false, message: 'A valid email address is required.' }
  }

  if (typeof body.full_name !== 'string' || body.full_name.trim().length < 2) {
    return { ok: false, message: 'Full name must be at least 2 characters.' }
  }

  if (typeof body.role !== 'string' || !VALID_ROLES.includes(body.role as UserRole)) {
    return {
      ok: false,
      message: 'Role must be one of: director, system_manager, dept_lead, employee.',
    }
  }

  let departmentId: string | null = null
  if (body.department_id !== undefined && body.department_id !== null && body.department_id !== '') {
    if (typeof body.department_id !== 'string' || !UUID_REGEX.test(body.department_id)) {
      return { ok: false, message: 'department_id must be a valid UUID or null.' }
    }
    departmentId = body.department_id
  }

  if (
    typeof body.daily_capacity_hours !== 'number' ||
    !Number.isFinite(body.daily_capacity_hours) ||
    body.daily_capacity_hours < 1 ||
    body.daily_capacity_hours > 24
  ) {
    return {
      ok: false,
      message: 'daily_capacity_hours must be a number between 1 and 24.',
    }
  }

  const isActive = typeof body.is_active === 'boolean' ? body.is_active : true

  let redirectTo: string | undefined
  if (body.redirect_to !== undefined) {
    if (typeof body.redirect_to !== 'string' || !body.redirect_to.startsWith('http')) {
      return { ok: false, message: 'redirect_to must be a valid HTTP(S) URL.' }
    }
    redirectTo = body.redirect_to
  }

  return {
    ok: true,
    data: {
      email: body.email.trim().toLowerCase(),
      full_name: body.full_name.trim(),
      role: body.role as UserRole,
      department_id: departmentId,
      daily_capacity_hours: body.daily_capacity_hours,
      is_active: isActive,
      redirect_to: redirectTo,
    },
  }
}
