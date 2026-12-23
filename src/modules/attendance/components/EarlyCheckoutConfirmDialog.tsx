import { ConfirmDialog } from '@/components/shared/ConfirmDialog'

export interface EarlyCheckoutConfirmDialogProps {
  open: boolean
  reason: string
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function EarlyCheckoutConfirmDialog({
  open,
  reason,
  onOpenChange,
  onConfirm,
}: EarlyCheckoutConfirmDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Confirm Early Check Out"
      description={`${reason} Are you sure you want to check out now? Official attendance classification is determined by the server.`}
      confirmLabel="Proceed with Check Out"
      cancelLabel="Stay Logged In"
      destructive
      onConfirm={onConfirm}
    />
  )
}
