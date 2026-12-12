import type { UserRole } from './auth.ts'

export interface InviteUserRequest {
  email: string
  full_name: string
  role: UserRole
  department: string
  daily_capacity_hrs: number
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

  if (typeof body.department !== 'string' || body.department.trim().length < 1) {
    return { ok: false, message: 'department is required and must be a non-empty string.' }
  }

  if (
    typeof body.daily_capacity_hrs !== 'number' ||
    !Number.isFinite(body.daily_capacity_hrs) ||
    body.daily_capacity_hrs < 1 ||
    body.daily_capacity_hrs > 24
  ) {
    return {
      ok: false,
      message: 'daily_capacity_hrs must be a number between 1 and 24.',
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
      department: body.department.trim(),
      daily_capacity_hrs: body.daily_capacity_hrs,
      is_active: isActive,
      redirect_to: redirectTo,
    },
  }
}
