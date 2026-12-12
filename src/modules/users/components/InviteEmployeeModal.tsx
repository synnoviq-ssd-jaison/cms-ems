import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import {
  inviteEmployeeSchema,
  type InviteEmployeeFormValues,
} from '@/modules/users/schemas/users.schemas'
import type { Department } from '@/modules/users/types/users.types'

interface InviteEmployeeModalProps {
  open: boolean
  departments: Department[]
  isSubmitting: boolean
  errorMessage: string | null
  onClose: () => void
  onSubmit: (values: InviteEmployeeFormValues) => Promise<void>
}

export function InviteEmployeeModal({
  open,
  departments,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: InviteEmployeeModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteEmployeeFormValues>({
    resolver: zodResolver(inviteEmployeeSchema),
    defaultValues: {
      email: '',
      full_name: '',
      role: 'employee',
      department_id: null,
      daily_capacity_hours: 8,
    },
  })

  if (!open) {
    return null
  }

  const handleFormSubmit = async (values: InviteEmployeeFormValues) => {
    await onSubmit({
      ...values,
      department_id: values.department_id || null,
    })
    reset()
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
              <label className="block text-sm font-medium">Daily Capacity (hrs)</label>
              <input
                type="number"
                min={1}
                max={24}
                {...register('daily_capacity_hours', { valueAsNumber: true })}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
              {errors.daily_capacity_hours && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.daily_capacity_hours.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium">Department</label>
            <select
              {...register('department_id')}
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Unassigned</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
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
