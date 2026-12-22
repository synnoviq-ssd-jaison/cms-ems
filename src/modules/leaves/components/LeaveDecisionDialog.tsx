import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
import { FormField } from '@/components/shared/FormField'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import type { LeaveDecision } from '@/modules/leaves/schemas/leaves.schemas'
import {
  getLeaveDocumentSignedUrl,
  type LeaveRecord,
} from '@/modules/leaves/services/leaves.service'
import {
  calculateLeaveDays,
  formatLeaveTypeLabel,
} from '@/modules/leaves/utils/leave-helpers'

const approveFormSchema = z.object({
  reviewNote: z.string().trim().max(300, 'Note must be 300 characters or fewer.'),
})

const rejectFormSchema = z.object({
  reviewNote: z
    .string()
    .trim()
    .min(3, 'Provide a brief reason for rejecting this leave request.')
    .max(300, 'Note must be 300 characters or fewer.'),
})

type DecisionFormValues = z.infer<typeof approveFormSchema>

export interface LeaveDecisionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  decision: LeaveDecision
  leave: LeaveRecord | null
  employeeName: string
  isSubmittingExternal?: boolean
  onConfirmDecision: (
    leaveId: string,
    decision: LeaveDecision,
    note?: string,
  ) => Promise<void>
}

function LeaveDecisionDialogBody({
  onOpenChange,
  decision,
  leave,
  employeeName,
  isSubmittingExternal,
  onConfirmDecision,
}: Omit<LeaveDecisionDialogProps, 'open'> & { leave: LeaveRecord }) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false)
  const isReject = decision === 'rejected'

  const {
    register,
    handleSubmit,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DecisionFormValues>({
    resolver: zodResolver(isReject ? rejectFormSchema : approveFormSchema),
    defaultValues: { reviewNote: '' },
  })

  const days = calculateLeaveDays(leave.start_date, leave.end_date)
  const busy = isSubmitting || isSubmittingExternal

  const handleClose = (nextOpen: boolean) => {
    if (busy) return
    if (!nextOpen) {
      setSubmitError(null)
      setConfirmApproveOpen(false)
      reset({ reviewNote: '' })
    }
    onOpenChange(nextOpen)
  }

  const executeDecision = async () => {
    setSubmitError(null)
    try {
      await onConfirmDecision(leave.id, decision, getValues('reviewNote'))
      reset({ reviewNote: '' })
      onOpenChange(false)
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to review leave request.',
      )
    }
  }

  const onSubmit = async () => {
    if (!isReject) {
      setConfirmApproveOpen(true)
      return
    }
    await executeDecision()
  }

  return (
    <>
      <Dialog open onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isReject ? (
                <XCircle aria-hidden="true" className="size-4 text-destructive" />
              ) : (
                <CheckCircle2
                  aria-hidden="true"
                  className="size-4 text-emerald-600 dark:text-emerald-400"
                />
              )}
              <span>
                {isReject ? 'Reject Leave Request' : 'Approve Leave Request'}
              </span>
            </DialogTitle>
            <DialogDescription>
              Reviewing request for{' '}
              <span className="font-medium text-foreground">{employeeName}</span>
              .
            </DialogDescription>
          </DialogHeader>

          <div className="mb-4 space-y-1.5 rounded-lg border border-border bg-muted/30 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">
                {formatLeaveTypeLabel(leave.leave_type)} Leave · {days}{' '}
                {days === 1 ? 'day' : 'days'}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {leave.start_date === leave.end_date
                  ? leave.start_date
                  : `${leave.start_date} to ${leave.end_date}`}
              </span>
            </div>
            <p className="font-mono text-[11px] text-muted-foreground" title={leave.id}>
              {formatId(leave.id, ID_PREFIXES.LEAVE, leave.short_code)}
            </p>
            {leave.reason ? (
              <p className="text-foreground">
                <span className="text-muted-foreground">Reason: </span>
                {leave.reason}
              </p>
            ) : null}
            {leave.document_url ? (
              <div>
                <button
                  type="button"
                  className="font-medium text-primary underline underline-offset-4"
                  onClick={async () => {
                    try {
                      const url = await getLeaveDocumentSignedUrl(leave.document_url as string)
                      window.open(url, '_blank', 'noopener,noreferrer')
                    } catch (err) {
                      setSubmitError(
                        err instanceof Error ? err.message : 'Unable to open document.',
                      )
                    }
                  }}
                >
                  View Supporting Document
                </button>
              </div>
            ) : null}
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
            aria-busy={busy}
          >
            <FormField
              id="leave-review-note"
              label={
                isReject
                  ? 'Rejection Reason'
                  : 'Review Note (Optional)'
              }
              required={isReject}
              hint={
                isReject
                  ? 'Saved with the rejected leave record.'
                  : 'Optional review note saved with the decision.'
              }
              error={errors.reviewNote?.message}
            >
              <Textarea
                id="leave-review-note"
                rows={3}
                placeholder={
                  isReject
                    ? 'e.g. Overlaps with scheduled sprint delivery'
                    : 'e.g. Team coverage confirmed'
                }
                disabled={busy}
                aria-invalid={errors.reviewNote ? 'true' : 'false'}
                {...register('reviewNote')}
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

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleClose(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={isReject ? 'destructive' : 'default'}
                disabled={busy}
              >
                {busy ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>
                    {isReject ? 'Confirm Rejection' : 'Proceed to Confirm'}
                  </span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmApproveOpen}
        onOpenChange={setConfirmApproveOpen}
        title="Confirm leave approval?"
        description={`Approve ${formatLeaveTypeLabel(leave.leave_type)} leave (${days} ${days === 1 ? 'day' : 'days'}) for ${employeeName} from ${leave.start_date} to ${leave.end_date}?`}
        confirmLabel="Approve Request"
        cancelLabel="Back"
        onConfirm={() => {
          void executeDecision()
        }}
      />
    </>
  )
}

export function LeaveDecisionDialog({
  open,
  onOpenChange,
  decision,
  leave,
  employeeName,
  isSubmittingExternal = false,
  onConfirmDecision,
}: LeaveDecisionDialogProps) {
  if (!open || !leave) {
    return null
  }

  return (
    <LeaveDecisionDialogBody
      key={`${leave.id}-${decision}`}
      onOpenChange={onOpenChange}
      decision={decision}
      leave={leave}
      employeeName={employeeName}
      isSubmittingExternal={isSubmittingExternal}
      onConfirmDecision={onConfirmDecision}
    />
  )
}
