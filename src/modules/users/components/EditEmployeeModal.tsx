import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import type { UserGenderCategory, UserRole } from '@/modules/auth'
import {
  GENDER_CATEGORY_OPTIONS,
  getLunchBreakSlotForGender,
} from '@/modules/attendance'
import {
  updateEmployeeSchema,
  type UpdateEmployeeFormValues,
} from '@/modules/users/schemas/users.schemas'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

interface EditEmployeeModalProps {
  employee: EmployeeRecord | null
  isSubmitting: boolean
  errorMessage: string | null
  onClose: () => void
  onSubmit: (
    employeeId: string,
    values: UpdateEmployeeFormValues,
    role: UserRole,
  ) => Promise<void>
}

export function EditEmployeeModal({
  employee,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: EditEmployeeModalProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('employee')
  const [selectedGender, setSelectedGender] = useState<UserGenderCategory | ''>('')
  const [capacityHours, setCapacityHours] = useState(8)
  const [capacityMinutes, setCapacityMinutes] = useState(0)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<UpdateEmployeeFormValues>({
    resolver: zodResolver(updateEmployeeSchema),
  })

  useEffect(() => {
    if (employee) {
      const totalMins = Math.round((employee.daily_capacity_hrs || 0) * 60)
      setCapacityHours(Math.floor(totalMins / 60))
      setCapacityMinutes(totalMins % 60)
      reset({
        full_name: employee.full_name,
        department: employee.department,
        daily_capacity_hrs: employee.daily_capacity_hrs,
        is_active: employee.is_active,
        gender_category: employee.gender_category ?? null,
      })
      setSelectedRole(employee.role)
      setSelectedGender(employee.gender_category ?? '')
    }
  }, [employee, reset])

  const syncCapacity = (hrs: number, mins: number) => {
    const safeHrs = Number.isFinite(hrs) ? Math.max(0, Math.min(24, Math.trunc(hrs))) : 0
    const safeMins = Number.isFinite(mins) ? Math.max(0, Math.min(59, Math.trunc(mins))) : 0
    setCapacityHours(safeHrs)
    setCapacityMinutes(safeMins)
    setValue('daily_capacity_hrs', Number((safeHrs + safeMins / 60).toFixed(2)), {
      shouldValidate: true,
    })
  }

  if (!employee) {
    return null
  }

  const normalizedGender: UserGenderCategory | null =
    selectedGender === 'male' || selectedGender === 'female' ? selectedGender : null
  const lunchSlot = getLunchBreakSlotForGender(normalizedGender)

  const handleFormSubmit = async (values: UpdateEmployeeFormValues) => {
    await onSubmit(
      employee.id,
      {
        ...values,
        gender_category: normalizedGender,
      },
      selectedRole,
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-employee-title"
    >
      <div className="w-full max-w-md rounded-lg border bg-background p-6 shadow-lg">
        <h2 id="edit-employee-title" className="text-lg font-semibold">Edit Employee</h2>
        <p className="mt-1 text-sm text-muted-foreground">{employee.email}</p>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="mt-4 space-y-4">
          <div>
            <label htmlFor="edit-employee-full-name" className="block text-sm font-medium">
              Full Name
            </label>
            <input
              id="edit-employee-full-name"
              type="text"
              {...register('full_name')}
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
            {errors.full_name && (
              <p className="mt-1 text-xs text-destructive">{errors.full_name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-employee-role" className="block text-sm font-medium">
                Role
              </label>
              <select
                id="edit-employee-role"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="employee">Employee</option>
                <option value="dept_lead">Dept Lead</option>
                <option value="system_manager">System Manager</option>
                <option value="director">Director</option>
              </select>
            </div>

            <div>
              <label htmlFor="edit-employee-capacity" className="block text-sm font-medium">
                Daily Capacity
              </label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
                    id="edit-employee-capacity"
                    type="number"
                    aria-label="Daily Capacity Hours"
                    min={0}
                    max={24}
                    value={capacityHours}
                    onChange={(e) => syncCapacity(Number(e.target.value), capacityMinutes)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 pr-9 text-sm"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    hrs
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    aria-label="Daily Capacity Minutes"
                    min={0}
                    max={59}
                    value={capacityMinutes}
                    onChange={(e) => syncCapacity(capacityHours, Number(e.target.value))}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 pr-10 text-sm"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    min
                  </span>
                </div>
              </div>
              {errors.daily_capacity_hrs && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.daily_capacity_hrs.message}
                </p>
              )}
              <p className="mt-1 text-[11px] text-muted-foreground">
                Standard shift: 8h 10m/day (49h/week, Mon–Sat).
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="edit-employee-department" className="block text-sm font-medium">
              Department
            </label>
            <input
              id="edit-employee-department"
              type="text"
              {...register('department')}
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
            {errors.department && (
              <p className="mt-1 text-xs text-destructive">{errors.department.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="edit-employee-gender" className="block text-sm font-medium">
              Gender Category (Lunch Schedule)
            </label>
            <select
              id="edit-employee-gender"
              value={selectedGender}
              onChange={(e) =>
                setSelectedGender(e.target.value as UserGenderCategory | '')
              }
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Not specified</option>
              {GENDER_CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} ({option.lunchWindowLabel})
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {lunchSlot
                ? `Assigned lunch break slot: ${lunchSlot.label}.`
                : 'No gender category selected — lunch break slot will remain unassigned.'}
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('is_active')} className="h-4 w-4 rounded border" />
            Active employee
          </label>

          {errorMessage && <p className="text-sm text-destructive">{errorMessage}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
