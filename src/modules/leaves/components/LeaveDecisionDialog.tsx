import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
import { FormField } from '@/components/shared/FormField'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import {
  leaveDecisionSchema,
  rejectLeaveDecisionSchema,
  type LeaveDecisionFormValues,
} from '@/modules/leaves/schemas/leave.schemas'
import type { LeaveRequest } from '@/modules/leaves/types/leave.types'

export type LeaveDecisionMode = 'approve' | 'reject'

export interface LeaveDecisionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: LeaveDecisionMode
  request: LeaveRequest | null
  employeeName: string
  onConfirmDecision: (
    requestId: string,
    mode: LeaveDecisionMode,
    decisionNote: string,
  ) => Promise<void> | void
}

export function LeaveDecisionDialog({
  open,
  onOpenChange,
  mode,
  request,
  employeeName,
  onConfirmDecision,
}: LeaveDecisionDialogProps) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false)
  const [pendingApproveNote, setPendingApproveNote] = useState('')
  const isReject = mode === 'reject'

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeaveDecisionFormValues>({
    resolver: zodResolver(
      isReject ? rejectLeaveDecisionSchema : leaveDecisionSchema,
    ),
    defaultValues: { decisionNote: '' },
  })

  useEffect(() => {
    if (open) {
      setSubmitError(null)
      setConfirmApproveOpen(false)
      setPendingApproveNote('')
      reset({ decisionNote: '' })
    }
  }, [open, mode, request?.id, reset])

  if (!request) {
    return null
  }

  const handleClose = (nextOpen: boolean) => {
    if (isSubmitting) return
    if (!nextOpen) {
      setSubmitError(null)
    }
    onOpenChange(nextOpen)
  }

  const executeDecision = async (note: string) => {
    setSubmitError(null)
    try {
      await new Promise((resolve) => setTimeout(resolve, 150))
      await onConfirmDecision(request.id, mode, note)
      onOpenChange(false)
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to update leave request status.',
      )
    }
  }

  const onSubmit = async (values: LeaveDecisionFormValues) => {
    if (!isReject) {
      setPendingApproveNote(values.decisionNote)
      setConfirmApproveOpen(true)
      return
    }
    await executeDecision(values.decisionNote)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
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
            Reviewing <span className="font-mono">{request.id}</span> for{' '}
            <span className="font-medium text-foreground">{employeeName}</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="mb-4 space-y-1.5 rounded-lg border border-border bg-muted/30 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">
              {request.leaveType} Leave · {request.days}{' '}
              {request.days === 1 ? 'day' : 'days'}
            </span>
            <span className="text-muted-foreground tabular-nums">
              {request.startDate === request.endDate
                ? request.startDate
                : `${request.startDate} to ${request.endDate}`}
            </span>
          </div>
          <p className="text-muted-foreground">{request.reason}</p>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
          aria-busy={isSubmitting}
        >
          <FormField
            id="leave-decision-note"
            label={isReject ? 'Rejection Reason' : 'Approval Note (Optional)'}
            required={isReject}
            hint={
              isReject
                ? 'Provide a clear reason visible on the request details.'
                : 'Optional note for handoff or scheduling context.'
            }
            error={errors.decisionNote?.message}
          >
            <Textarea
              id="leave-decision-note"
              rows={3}
              placeholder={
                isReject
                  ? 'e.g. Overlaps with critical sprint release'
                  : 'e.g. Approved with team coverage confirmed'
              }
              disabled={isSubmitting}
              aria-invalid={errors.decisionNote ? 'true' : 'false'}
              {...register('decisionNote')}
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
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={isReject ? 'destructive' : 'default'}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>
                  {isReject ? 'Confirm Rejection' : 'Confirm Approval'}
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
        description={`Approve ${request.leaveType} leave (${request.days} ${request.days === 1 ? 'day' : 'days'}) for ${employeeName} from ${request.startDate} to ${request.endDate}?`}
        confirmLabel="Approve Request"
        cancelLabel="Back"
        onConfirm={() => {
          void executeDecision(pendingApproveNote)
        }}
      />
    </>
  )
}
