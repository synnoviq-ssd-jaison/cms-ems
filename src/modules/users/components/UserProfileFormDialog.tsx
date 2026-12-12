import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, Info, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { FormField } from '@/components/shared/FormField'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EMPLOYEE_DEPARTMENTS } from '@/modules/users/services/employees.mock'
import type {
  Employee,
  EmployeeActiveStatus,
  UserProfileFormInput,
} from '@/modules/users/types/employee.types'

const activeStatusSchema = z.enum(['Active', 'Inactive'])

const userProfileSchema = z.object({
  profileName: z
    .string()
    .trim()
    .min(2, 'Profile name must be at least 2 characters.')
    .max(100, 'Profile name must be 100 characters or fewer.'),
  department: z.string().trim().min(1, 'Department is required.'),
  capacity: z
    .number({ error: 'Enter a valid numeric capacity (0–100).' })
    .min(0, 'Capacity cannot be less than 0%.')
    .max(100, 'Capacity cannot exceed 100%.'),
  activeStatus: activeStatusSchema,
})

const EMPTY_PROFILE_VALUES: UserProfileFormInput = {
  profileName: '',
  department: EMPLOYEE_DEPARTMENTS[0],
  capacity: 100,
  activeStatus: 'Active',
}

function toProfileFormValues(employee: Employee | null): UserProfileFormInput {
  if (!employee) return EMPTY_PROFILE_VALUES
  return {
    profileName: employee.fullName,
    department: employee.department,
    capacity: employee.capacity,
    activeStatus: employee.activeStatus,
  }
}

export interface UserProfileFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingEmployee: Employee | null
  onSaveProfile: (
    values: UserProfileFormInput,
    editingEmployeeId?: string,
  ) => Promise<void> | void
}

export function UserProfileFormDialog({
  open,
  onOpenChange,
  editingEmployee,
  onSaveProfile,
}: UserProfileFormDialogProps) {
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isEditMode = editingEmployee !== null

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<UserProfileFormInput>({
    resolver: zodResolver(userProfileSchema),
    mode: 'onTouched',
    defaultValues: toProfileFormValues(editingEmployee),
  })

  useEffect(() => {
    if (open) {
      reset(toProfileFormValues(editingEmployee))
    }
  }, [open, editingEmployee, reset])

  const handleCloseAttempt = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !isSubmitting) {
      setDiscardConfirmOpen(true)
      return
    }
    if (!nextOpen) {
      setSubmitError(null)
      reset(toProfileFormValues(editingEmployee))
    }
    onOpenChange(nextOpen)
  }

  const handleReset = () => {
    setSubmitError(null)
    reset(toProfileFormValues(editingEmployee))
  }

  const onSubmit = async (values: UserProfileFormInput) => {
    setSubmitError(null)
    try {
      await new Promise((resolve) => setTimeout(resolve, 300))
      await onSaveProfile(values, editingEmployee?.id)
      reset(toProfileFormValues(editingEmployee))
      onOpenChange(false)
    } catch {
      setSubmitError(
        'Unable to update local demo profile state. Please check your entries and try again.',
      )
    }
  }

  const departmentChoices =
    editingEmployee &&
    !EMPLOYEE_DEPARTMENTS.includes(editingEmployee.department)
      ? [editingEmployee.department, ...EMPLOYEE_DEPARTMENTS]
      : EMPLOYEE_DEPARTMENTS

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isEditMode ? 'Edit User Profile' : 'Create User Profile'}
            </DialogTitle>
            <DialogDescription>
              {isEditMode
                ? `Update local profile fields for ${editingEmployee.fullName}.`
                : 'Add a synthetic employee profile to local React state.'}
            </DialogDescription>
          </DialogHeader>

          <div
            role="note"
            className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground"
          >
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-foreground" />
            <span>
              Frontend demo only: changes are kept in local React state and will
              reset after a browser refresh. No database or Supabase RPC call is
              made.
            </span>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
            aria-busy={isSubmitting}
          >
            <FormField
              id="profile-name"
              label="Profile Name"
              required
              error={errors.profileName?.message}
            >
              <Input
                id="profile-name"
                placeholder="e.g. Jordan Rivera"
                aria-invalid={errors.profileName ? 'true' : 'false'}
                aria-describedby={
                  errors.profileName ? 'profile-name-error' : undefined
                }
                disabled={isSubmitting}
                {...register('profileName')}
              />
            </FormField>

            <FormField
              id="profile-department"
              label="Department"
              required
              error={errors.department?.message}
            >
              <Select
                id="profile-department"
                aria-invalid={errors.department ? 'true' : 'false'}
                aria-describedby={
                  errors.department ? 'profile-department-error' : undefined
                }
                disabled={isSubmitting}
                {...register('department')}
              >
                {departmentChoices.map((department) => (
                  <option key={department} value={department}>
                    {department}
                  </option>
                ))}
              </Select>
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="profile-capacity"
                label="Capacity (%)"
                required
                hint="Allocated workload capacity (0 to 100)."
                error={errors.capacity?.message}
              >
                <Input
                  id="profile-capacity"
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  placeholder="100"
                  aria-invalid={errors.capacity ? 'true' : 'false'}
                  aria-describedby={
                    errors.capacity
                      ? 'profile-capacity-error'
                      : 'profile-capacity-hint'
                  }
                  disabled={isSubmitting}
                  {...register('capacity', { valueAsNumber: true })}
                />
              </FormField>

              <FormField
                id="profile-active-status"
                label="Profile Status"
                required
                hint="Active or Inactive in directory."
                error={errors.activeStatus?.message}
              >
                <Select
                  id="profile-active-status"
                  aria-invalid={errors.activeStatus ? 'true' : 'false'}
                  disabled={isSubmitting}
                  {...register('activeStatus')}
                >
                  {(['Active', 'Inactive'] as const satisfies readonly EmployeeActiveStatus[]).map(
                    (status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ),
                  )}
                </Select>
              </FormField>
            </div>

            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <DialogFooter className="sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={handleReset}
                disabled={isSubmitting || !isDirty}
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                <span>Reset</span>
              </Button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCloseAttempt(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                      <span>Saving demo state...</span>
                    </>
                  ) : (
                    <span>{isEditMode ? 'Update Profile' : 'Create Profile'}</span>
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={discardConfirmOpen}
        onOpenChange={setDiscardConfirmOpen}
        title="Discard profile changes?"
        description="You have unsaved changes in this user profile form. Discard them and close?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          setSubmitError(null)
          reset(toProfileFormValues(editingEmployee))
          onOpenChange(false)
        }}
      />
    </>
  )
}
