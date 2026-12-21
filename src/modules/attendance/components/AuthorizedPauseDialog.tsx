import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { MAX_PAUSE_REASON_LENGTH } from '@/modules/attendance/constants/attendance.constants'
import { validatePauseReason } from '@/modules/attendance/utils/attendance.utils'

export interface AuthorizedPauseDialogProps {
  open: boolean
  isSubmitting: boolean
  serverError: string | null
  onOpenChange: (open: boolean) => void
  onSubmit: (reason: string) => Promise<void>
}

export function AuthorizedPauseDialog({
  open,
  isSubmitting,
  serverError,
  onOpenChange,
  onSubmit,
}: AuthorizedPauseDialogProps) {
  const [reason, setReason] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (isSubmitting) {
      return
    }
    if (!nextOpen) {
      setReason('')
      setValidationError(null)
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSubmitting) {
      return
    }
    const validation = validatePauseReason(reason)
    if (!validation.valid) {
      setValidationError(validation.error)
      return
    }
    setValidationError(null)
    await onSubmit(validation.reason)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Request Authorized Pause</DialogTitle>
          <DialogDescription>
            Provide a reason for pausing your active shift. The server will record this pause
            event and timestamp. You must explicitly resume when returning.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="authorized-pause-reason">Reason for pause</Label>
            <Textarea
              id="authorized-pause-reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                if (validationError) {
                  setValidationError(null)
                }
              }}
              placeholder="e.g. Client emergency call, power outage, approved errand..."
              maxLength={MAX_PAUSE_REASON_LENGTH}
              disabled={isSubmitting}
              aria-invalid={Boolean(validationError)}
              rows={3}
            />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Required</span>
              <span className="tabular-nums">
                {reason.trim().length}/{MAX_PAUSE_REASON_LENGTH}
              </span>
            </div>
            {validationError ? (
              <p role="alert" className="text-xs text-destructive">
                {validationError}
              </p>
            ) : null}
            {serverError ? (
              <p role="alert" className="text-xs text-destructive">
                {serverError}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !reason.trim()}>
              {isSubmitting ? 'Starting Pause...' : 'Start Authorized Pause'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
