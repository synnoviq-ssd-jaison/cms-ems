import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, CalendarDays, Loader2, RotateCcw } from 'lucide-react'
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
import { useAuth } from '@/modules/auth'
import { uploadLeaveDocument } from '@/modules/leaves/services/leaves.service'
import { validateLeaveSubmission } from '@/modules/leaves/utils/leave-policy'
import {
  createLeaveSchema,
  type CreateLeavePayload,
} from '@/modules/leaves/schemas/leaves.schemas'
import {
  LEAVE_TYPE_SUGGESTIONS,
  calculateLeaveDays,
  formatLeaveTypeLabel,
} from '@/modules/leaves/utils/leave-helpers'
import { getKolkataTodayString } from '@/modules/reports/utils/reports.utils'

export interface ApplyLeaveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  employeeName: string
  department: string
  isSubmittingExternal?: boolean
  onSubmitLeave: (input: CreateLeavePayload) => Promise<void>
}

export function ApplyLeaveDialog({
  open,
  onOpenChange,
  employeeName,
  department,
  isSubmittingExternal = false,
  onSubmitLeave,
}: ApplyLeaveDialogProps) {
  const { user } = useAuth()
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUploadingDoc, setIsUploadingDoc] = useState(false)

  const initialValues = useMemo<CreateLeavePayload>(() => {
    const today = getKolkataTodayString()
    return {
      leave_type: 'annual',
      start_date: today,
      end_date: today,
      reason: '',
      document_url: null,
    }
  }, [])

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CreateLeavePayload>({
    resolver: zodResolver(createLeaveSchema),
    mode: 'onTouched',
    defaultValues: initialValues,
  })

  const [watchedStart, watchedEnd, watchedType] = useWatch({
    control,
    name: ['start_date', 'end_date', 'leave_type'],
  })

  useEffect(() => {
    setSubmitError(null)
  }, [watchedStart, watchedEnd, watchedType])

  const calculatedDays = calculateLeaveDays(watchedStart ?? '', watchedEnd ?? '')
  const requiresDocument = calculatedDays > 2
  const busy = isSubmitting || isSubmittingExternal || isUploadingDoc

  const handleCloseAttempt = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !busy) {
      setDiscardConfirmOpen(true)
      return
    }
    if (!nextOpen) {
      setSubmitError(null)
      setSelectedFile(null)
      reset(initialValues)
    }
    onOpenChange(nextOpen)
  }

  const handleReset = () => {
    setSubmitError(null)
    setSelectedFile(null)
    reset(initialValues)
  }

  const onSubmit = async (values: CreateLeavePayload) => {
    setSubmitError(null)
    const policyCheck = validateLeaveSubmission({
      leaveType: values.leave_type,
      startDate: values.start_date,
      endDate: values.end_date,
      reason: values.reason ?? '',
      hasDocument: Boolean(selectedFile || values.document_url),
    })

    if (!policyCheck.ok) {
      setSubmitError(policyCheck.message)
      return
    }

    try {
      let documentUrl = values.document_url ?? null
      if (selectedFile) {
        if (!user?.id) {
          throw new Error('You must be signed in to upload a supporting document.')
        }
        setIsUploadingDoc(true)
        documentUrl = await uploadLeaveDocument(user.id, selectedFile)
      }
      await onSubmitLeave({
        ...values,
        reason: (values.reason ?? '').trim(),
        document_url: documentUrl,
      })
      setSelectedFile(null)
      reset(initialValues)
      onOpenChange(false)
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to submit leave request.',
      )
    } finally {
      setIsUploadingDoc(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Submit Leave Request</DialogTitle>
            <DialogDescription>
              Submit a leave request for your authenticated account. Overlapping
              pending or approved dates are not permitted.
            </DialogDescription>
          </DialogHeader>

          <div className="mb-4 rounded-lg border border-border bg-muted/30 p-3 text-xs">
            <p className="font-medium text-foreground">{employeeName}</p>
            <p className="mt-0.5 text-muted-foreground">
              {department || 'Unassigned'}
            </p>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
            aria-busy={busy}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="leave-type"
                label="Leave Type"
                required
                error={errors.leave_type?.message}
              >
                <Select
                  id="leave-type"
                  disabled={busy}
                  aria-invalid={errors.leave_type ? 'true' : 'false'}
                  {...register('leave_type')}
                >
                  {LEAVE_TYPE_SUGGESTIONS.map((type) => (
                    <option key={type} value={type}>
                      {formatLeaveTypeLabel(type)}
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
                error={errors.start_date?.message}
              >
                <Input
                  id="leave-start-date"
                  type="date"
                  disabled={busy}
                  aria-invalid={errors.start_date ? 'true' : 'false'}
                  {...register('start_date')}
                />
              </FormField>

              <FormField
                id="leave-end-date"
                label="End Date"
                required
                error={errors.end_date?.message}
              >
                <Input
                  id="leave-end-date"
                  type="date"
                  disabled={busy}
                  aria-invalid={errors.end_date ? 'true' : 'false'}
                  {...register('end_date')}
                />
              </FormField>
            </div>

            <FormField
              id="leave-reason"
              label="Reason"
              required
              hint={
                requiresDocument
                  ? 'Detailed reason required (minimum 10 characters for >2 days).'
                  : watchedType !== 'sick'
                    ? 'Non-sick leave must be submitted at least 24 hours in advance (IST).'
                    : 'Provide a clear reason for your leave request.'
              }
              error={errors.reason?.message}
            >
              <Textarea
                id="leave-reason"
                rows={3}
                disabled={busy}
                placeholder="Enter the reason for your leave request..."
                {...register('reason')}
              />
            </FormField>

            {requiresDocument ? (
              <FormField
                id="leave-document"
                label="Supporting Document"
                required
                hint="Required for continuous leave exceeding 2 days (stored privately)."
              >
                <Input
                  id="leave-document"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  disabled={busy}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
                {selectedFile ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Selected: {selectedFile.name}
                  </p>
                ) : null}
              </FormField>
            ) : null}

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
                disabled={busy || !isDirty}
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                <span>Reset</span>
              </Button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCloseAttempt(false)}
                  disabled={busy}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? (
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
