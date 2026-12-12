import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select } from '@/components/ui/select'
import { FormField } from '@/components/shared/FormField'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import {
  SAMPLE_ROLE_OPTIONS,
  getSampleRoleLabel,
} from '@/modules/users/services/employees.mock'
import type {
  AssignRoleFormInput,
  Employee,
  SampleEmployeeRole,
} from '@/modules/users/types/employee.types'

const sampleRoleSchema = z.object({
  sampleRole: z.enum([
    'admin_sample',
    'manager_sample',
    'staff_sample',
    'viewer_sample',
  ]),
})

export interface AssignRoleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  employee: Employee | null
  onAssignRole: (
    employeeId: string,
    newRole: SampleEmployeeRole,
  ) => Promise<void> | void
}

export function AssignRoleDialog({
  open,
  onOpenChange,
  employee,
  onAssignRole,
}: AssignRoleDialogProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingRole, setPendingRole] = useState<SampleEmployeeRole | null>(null)
  const [isApplying, setIsApplying] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AssignRoleFormInput>({
    resolver: zodResolver(sampleRoleSchema),
    defaultValues: {
      sampleRole: employee?.sampleRole ?? 'staff_sample',
    },
  })

  const selectedRole = useWatch({ control, name: 'sampleRole' })

  useEffect(() => {
    if (open && employee) {
      reset({ sampleRole: employee.sampleRole })
    }
  }, [open, employee, reset])

  if (!employee) {
    return null
  }

  const selectedOption = SAMPLE_ROLE_OPTIONS.find(
    (option) => option.value === selectedRole,
  )
  const isUnchanged = selectedRole === employee.sampleRole

  const handleClose = (nextOpen: boolean) => {
    if (isApplying) return
    if (!nextOpen) {
      setSubmitError(null)
      setPendingRole(null)
    }
    onOpenChange(nextOpen)
  }

  const handleRequestConfirm = (values: AssignRoleFormInput) => {
    setSubmitError(null)
    setPendingRole(values.sampleRole)
    setConfirmOpen(true)
  }

  const handleConfirmApply = async () => {
    if (!pendingRole) return
    setIsApplying(true)
    setSubmitError(null)
    try {
      await new Promise((resolve) => setTimeout(resolve, 300))
      await onAssignRole(employee.id, pendingRole)
      setPendingRole(null)
      onOpenChange(false)
    } catch {
      setSubmitError('Unable to update sample role in local demo state.')
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Assign Sample Role</DialogTitle>
              <Badge variant="warning">Placeholder Values</Badge>
            </div>
            <DialogDescription>
              Update the sample display role for{' '}
              <span className="font-medium text-foreground">
                {employee.fullName}
              </span>{' '}
              ({employee.id}).
            </DialogDescription>
          </DialogHeader>

          <div
            role="note"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">Sample Roles Only (Frontend Demo)</p>
              <p className="leading-relaxed">
                These options are placeholder values until actual backend{' '}
                <code className="font-mono">app_role</code> values are provided.
                No permissions or database roles are modified.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit(handleRequestConfirm)}
            noValidate
            className="space-y-4"
            aria-busy={isApplying}
          >
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <span className="text-muted-foreground">Current Sample Role: </span>
              <span className="font-medium text-foreground">
                {getSampleRoleLabel(employee.sampleRole)}
              </span>
            </div>

            <FormField
              id="assign-sample-role"
              label="Sample Role (Placeholder)"
              required
              hint={selectedOption?.description}
              error={errors.sampleRole?.message}
            >
              <Select
                id="assign-sample-role"
                disabled={isApplying}
                aria-invalid={errors.sampleRole ? 'true' : 'false'}
                {...register('sampleRole')}
              >
                {SAMPLE_ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </FormField>

            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleClose(false)}
                disabled={isApplying}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isApplying || isUnchanged}>
                {isApplying ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Update Sample Role</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm sample role update?"
        description={`Change ${employee.fullName}'s local demo role to ${
          pendingRole ? getSampleRoleLabel(pendingRole) : 'the selected role'
        }? Changes apply to local React state only and reset on page refresh.`}
        confirmLabel="Confirm update"
        cancelLabel="Cancel"
        onConfirm={handleConfirmApply}
      />
    </>
  )
}
