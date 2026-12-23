import type { UserRole } from '@/modules/auth'
import type { UpdateEmployeeFormValues } from '@/modules/users/schemas/users.schemas'
import type { EmployeeRecord, SetUserRoleInput, UpdateEmployeeInput } from '@/modules/users/types/users.types'

export type EmployeeUpdateOutcome =
  | {
      status: 'unchanged'
      genderCategoryPendingBackend?: boolean
    }
  | {
      status: 'updated'
      profileUpdated: boolean
      roleUpdated: boolean
      genderCategoryPendingBackend?: boolean
      updatedEmployee: EmployeeRecord
    }
  | {
      status: 'partial_failure'
      profileUpdated: true
      roleUpdated: false
      genderCategoryPendingBackend?: boolean
      updatedEmployee: EmployeeRecord
      errorMessage: string
    }

export async function executeEmployeeEdit(params: {
  employee: EmployeeRecord
  values: UpdateEmployeeFormValues
  nextRole: UserRole
  updateProfile: (input: UpdateEmployeeInput) => Promise<void>
  setRole: (input: SetUserRoleInput) => Promise<void>
}): Promise<EmployeeUpdateOutcome> {
  const previousGender = params.employee.gender_category ?? null
  const requestedGender =
    params.values.gender_category !== undefined
      ? params.values.gender_category
      : previousGender
  const genderChanged = requestedGender !== previousGender

  const normalizedValues: UpdateEmployeeFormValues = {
    full_name: params.values.full_name.trim(),
    department: params.values.department.trim(),
    daily_capacity_hrs: params.values.daily_capacity_hrs,
    is_active: params.values.is_active,
    gender_category: requestedGender,
  }

  const profileChanged =
    normalizedValues.full_name !== params.employee.full_name ||
    normalizedValues.department !== params.employee.department ||
    normalizedValues.daily_capacity_hrs !== params.employee.daily_capacity_hrs ||
    normalizedValues.is_active !== params.employee.is_active ||
    genderChanged

  const roleChanged = params.employee.role !== params.nextRole

  if (!profileChanged && !roleChanged) {
    return { status: 'unchanged' }
  }

  if (profileChanged) {
    await params.updateProfile({
      id: params.employee.id,
      full_name: normalizedValues.full_name,
      department: normalizedValues.department,
      daily_capacity_hrs: normalizedValues.daily_capacity_hrs,
      is_active: normalizedValues.is_active,
      ...(genderChanged ? { gender_category: requestedGender } : {}),
    })
  }

  const savedProfileSnapshot: EmployeeRecord = profileChanged
    ? {
        ...params.employee,
        ...normalizedValues,
      }
    : params.employee

  if (roleChanged) {
    try {
      await params.setRole({
        userId: params.employee.id,
        role: params.nextRole,
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update employee role.'
      if (profileChanged) {
        return {
          status: 'partial_failure',
          profileUpdated: true,
          roleUpdated: false,
          updatedEmployee: savedProfileSnapshot,
          errorMessage: message,
        }
      }
      throw err
    }
  }

  return {
    status: 'updated',
    profileUpdated: profileChanged,
    roleUpdated: roleChanged,
    updatedEmployee: {
      ...savedProfileSnapshot,
      role: params.nextRole,
    },
  }
}
