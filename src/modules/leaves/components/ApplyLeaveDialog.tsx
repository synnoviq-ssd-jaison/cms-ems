import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, CalendarDays, Info, Loader2, RotateCcw } from 'lucide-react'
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
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/shared/FormField'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { LEAVE_TYPE_OPTIONS } from '@/modules/leaves/services/leaves.mock'
import {
  createLeaveRequestSchema,
  type CreateLeaveRequestFormValues,
} from '@/modules/leaves/schemas/leave.schemas'
import { calculateLeaveDays } from '@/modules/leaves/utils/leave-helpers'
import type { CreateLeaveRequestInput } from '@/modules/leaves/types/leave.types'
import type { Employee } from '@/modules/users/types/employee.types'

export interface ApplyLeaveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  eligibleEmployees: readonly Employee[]
  defaultEmployeeId?: string
  onSubmitLeave: (input: CreateLeaveRequestInput) => Promise<void> | void
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function ApplyLeaveDialog({
  open,
  onOpenChange,
  eligibleEmployees,
  defaultEmployeeId,
  onSubmitLeave,
}: ApplyLeaveDialogProps) {
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const initialValues = useMemo<CreateLeaveRequestFormValues>(() => {
    const today = getTodayIso()
    return {
      employeeId: defaultEmployeeId || eligibleEmployees[0]?.id || '',
      leaveType: 'Annual',
      startDate: today,
      endDate: today,
      reason: '',
    }
  }, [defaultEmployeeId, eligibleEmployees])

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CreateLeaveRequestFormValues>({
    resolver: zodResolver(createLeaveRequestSchema),
    mode: 'onTouched',
    defaultValues: initialValues,
  })

  const [watchedStart, watchedEnd] = useWatch({
    control,
    name: ['startDate', 'endDate'],
  })

  const calculatedDays = calculateLeaveDays(watchedStart ?? '', watchedEnd ?? '')

  useEffect(() => {
    if (open) {
      setSubmitError(null)
      reset(initialValues)
    }
  }, [open, initialValues, reset])

  const handleCloseAttempt = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !isSubmitting) {
      setDiscardConfirmOpen(true)
      return
    }
    if (!nextOpen) {
      setSubmitError(null)
      reset(initialValues)
    }
    onOpenChange(nextOpen)
  }

  const handleReset = () => {
    setSubmitError(null)
    reset(initialValues)
  }

  const onSubmit = async (values: CreateLeaveRequestFormValues) => {
    setSubmitError(null)
    try {
      await new Promise((resolve) => setTimeout(resolve, 150))
      await onSubmitLeave(values)
      reset(initialValues)
      onOpenChange(false)
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to submit leave request. Please check your entries.',
      )
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Submit Leave Request</DialogTitle>
            <DialogDescription>
              Create a new leave request in local demo state. Submitted requests
              start with Pending status.
            </DialogDescription>
          </DialogHeader>

          <div
            role="note"
            className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground"
          >
            <Info
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0 text-foreground"
            />
            <span>
              Frontend demo only: requests are stored in local memory and reset
              on browser refresh.
            </span>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
            aria-busy={isSubmitting}
          >
            <FormField
              id="leave-employee"
              label="Employee"
              required
              error={errors.employeeId?.message}
            >
              <Select
                id="leave-employee"
                disabled={isSubmitting || eligibleEmployees.length === 0}
                aria-invalid={errors.employeeId ? 'true' : 'false'}
                {...register('employeeId')}
              >
                {eligibleEmployees.length === 0 ? (
                  <option value="">No eligible active employees</option>
                ) : (
                  eligibleEmployees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.fullName} ({employee.id} · {employee.department})
                    </option>
                  ))
                )}
              </Select>
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="leave-type"
                label="Leave Type"
                required
                error={errors.leaveType?.message}
              >
                <Select
                  id="leave-type"
                  disabled={isSubmitting}
                  aria-invalid={errors.leaveType ? 'true' : 'false'}
                  {...register('leaveType')}
                >
                  {LEAVE_TYPE_OPTIONS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              </FormField>

              <div className="flex flex-col justify-end">
                <div className="flex h-9 items-center justify-between rounded-lg border border-border bg-muted/30 px-3 text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <CalendarDays aria-hidden="true" className="size-3.5" />
                    <span>Duration</span>
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {calculatedDays > 0
                      ? `${calculatedDays} ${calculatedDays === 1 ? 'day' : 'days'}`
                      : 'Invalid range'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="leave-start-date"
                label="Start Date"
                required
                error={errors.startDate?.message}
              >
                <Input
                  id="leave-start-date"
                  type="date"
                  disabled={isSubmitting}
                  aria-invalid={errors.startDate ? 'true' : 'false'}
                  {...register('startDate')}
                />
              </FormField>

              <FormField
                id="leave-end-date"
                label="End Date"
                required
                error={errors.endDate?.message}
              >
                <Input
                  id="leave-end-date"
                  type="date"
                  disabled={isSubmitting}
                  aria-invalid={errors.endDate ? 'true' : 'false'}
                  {...register('endDate')}
                />
              </FormField>
            </div>

            <FormField
              id="leave-reason"
              label="Reason"
              required
              hint="Briefly describe the reason for leave (5–500 characters)."
              error={errors.reason?.message}
            >
              <Textarea
                id="leave-reason"
                rows={3}
                placeholder="e.g. Scheduled family travel or medical appointment"
                disabled={isSubmitting}
                aria-invalid={errors.reason ? 'true' : 'false'}
                {...register('reason')}
              />
            </FormField>

            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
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
                <Button
                  type="submit"
                  disabled={isSubmitting || eligibleEmployees.length === 0}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Submit Request</span>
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
        title="Discard leave request draft?"
        description="You have unsaved entries in this leave request form. Discard them and close?"
        confirmLabel="Discard draft"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          setSubmitError(null)
          reset(initialValues)
          onOpenChange(false)
        }}
      />
    </>
  )
}
