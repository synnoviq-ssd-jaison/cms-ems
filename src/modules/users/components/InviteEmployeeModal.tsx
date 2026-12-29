import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import {
  inviteEmployeeSchema,
  type InviteEmployeeFormValues,
} from '@/modules/users/schemas/users.schemas'

interface InviteEmployeeModalProps {
  open: boolean
  isSubmitting: boolean
  errorMessage: string | null
  onClose: () => void
  onSubmit: (values: InviteEmployeeFormValues) => Promise<void>
}

export function InviteEmployeeModal({
  open,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: InviteEmployeeModalProps) {
  const [capacityHours, setCapacityHours] = useState(8)
  const [capacityMinutes, setCapacityMinutes] = useState(10)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<InviteEmployeeFormValues>({
    resolver: zodResolver(inviteEmployeeSchema),
    defaultValues: {
      email: '',
      full_name: '',
      role: 'employee',
      department: '',
      daily_capacity_hrs: 8.17,
    },
  })

  const syncCapacity = (hrs: number, mins: number) => {
    const safeHrs = Number.isFinite(hrs) ? Math.max(0, Math.min(24, Math.trunc(hrs))) : 0
    const safeMins = Number.isFinite(mins) ? Math.max(0, Math.min(59, Math.trunc(mins))) : 0
    setCapacityHours(safeHrs)
    setCapacityMinutes(safeMins)
    setValue('daily_capacity_hrs', Number((safeHrs + safeMins / 60).toFixed(2)), {
      shouldValidate: true,
    })
  }

  if (!open) {
    return null
  }

  const handleFormSubmit = async (values: InviteEmployeeFormValues) => {
    await onSubmit(values)
    reset()
    setCapacityHours(8)
    setCapacityMinutes(10)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg border bg-background p-6 shadow-lg">
        <h2 className="text-lg font-semibold">Invite Employee</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Send an invitation and create an employee profile.
        </p>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium">Full Name</label>
            <input
              type="text"
              {...register('full_name')}
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
            {errors.full_name && (
              <p className="mt-1 text-xs text-destructive">{errors.full_name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium">Email</label>
            <input
              type="email"
              {...register('email')}
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium">Role</label>
              <select
                {...register('role')}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="employee">Employee</option>
                <option value="dept_lead">Dept Lead</option>
                <option value="system_manager">System Manager</option>
                <option value="director">Director</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium">Daily Capacity</label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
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
            <label className="block text-sm font-medium">Department</label>
            <input
              type="text"
              {...register('department')}
              placeholder="e.g. Engineering"
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
            {errors.department && (
              <p className="mt-1 text-xs text-destructive">{errors.department.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium">Gender Category *</label>
            <select
              aria-label="Gender Category"
              defaultValue=""
              {...register('gender_category')}
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="" disabled>
                Select gender...
              </option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
            {errors.gender_category && (
              <p className="mt-1 text-xs text-destructive">{errors.gender_category.message}</p>
            )}
          </div>

          {errorMessage && <p className="text-sm text-destructive">{errorMessage}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Inviting...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
