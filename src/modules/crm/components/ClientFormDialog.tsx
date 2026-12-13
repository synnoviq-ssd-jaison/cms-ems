import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react'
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
import { CLIENT_STATUS_OPTIONS } from '@/modules/crm/constants/crm.constants'
import { clientFormSchema } from '@/modules/crm/schemas/clients.schemas'
import type {
  Client,
  ClientFormInput,
  ClientStatus,
} from '@/modules/crm/types/crm.types'

const EMPTY_CLIENT_VALUES: ClientFormInput = {
  companyName: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  industry: '',
  accountOwner: '',
  status: 'Active',
  city: '',
  notes: '',
}

function toClientFormValues(client: Client | null): ClientFormInput {
  if (!client) return EMPTY_CLIENT_VALUES
  return {
    companyName: client.companyName,
    contactName: client.contactName,
    contactEmail: client.contactEmail,
    contactPhone: client.contactPhone,
    industry: client.industry,
    accountOwner: client.accountOwner,
    status: client.status,
    city: client.city,
    notes: client.notes,
  }
}

export interface ClientFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingClient: Client | null
  onSaveClient: (
    values: ClientFormInput,
    editingClientId?: string,
  ) => Promise<void>
}

export function ClientFormDialog({
  open,
  onOpenChange,
  editingClient,
  onSaveClient,
}: ClientFormDialogProps) {
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isEditMode = editingClient !== null

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ClientFormInput>({
    resolver: zodResolver(clientFormSchema),
    mode: 'onTouched',
    defaultValues: toClientFormValues(editingClient),
  })

  useEffect(() => {
    if (open) {
      reset(toClientFormValues(editingClient))
    }
  }, [open, editingClient, reset])

  const handleCloseAttempt = (nextOpen: boolean) => {
    if (isSubmitting) return
    if (!nextOpen && isDirty) {
      setDiscardConfirmOpen(true)
      return
    }
    if (!nextOpen) {
      setSubmitError(null)
      reset(toClientFormValues(editingClient))
    }
    onOpenChange(nextOpen)
  }

  const handleReset = () => {
    setSubmitError(null)
    reset(toClientFormValues(editingClient))
  }

  const onSubmit = async (values: ClientFormInput) => {
    setSubmitError(null)
    try {
      await onSaveClient(values, editingClient?.id)
      reset(toClientFormValues(editingClient))
      onOpenChange(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save client record.',
      )
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{isEditMode ? 'Edit Client' : 'Add Client'}</DialogTitle>
            <DialogDescription>
              {isEditMode
                ? `Update organization and primary contact details for ${editingClient.companyName}.`
                : 'Create a new client organization record.'}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
            aria-busy={isSubmitting}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="client-company"
                label="Company Name"
                required
                error={errors.companyName?.message}
              >
                <Input
                  id="client-company"
                  placeholder="e.g. Summit Logistics Corp"
                  disabled={isSubmitting}
                  aria-invalid={errors.companyName ? 'true' : 'false'}
                  {...register('companyName')}
                />
              </FormField>

              <FormField
                id="client-industry"
                label="Industry"
                required
                error={errors.industry?.message}
              >
                <Input
                  id="client-industry"
                  placeholder="e.g. Manufacturing"
                  disabled={isSubmitting}
                  aria-invalid={errors.industry ? 'true' : 'false'}
                  {...register('industry')}
                />
              </FormField>

              <FormField
                id="client-contact-name"
                label="Primary Contact"
                required
                error={errors.contactName?.message}
              >
                <Input
                  id="client-contact-name"
                  placeholder="Full name"
                  disabled={isSubmitting}
                  aria-invalid={errors.contactName ? 'true' : 'false'}
                  {...register('contactName')}
                />
              </FormField>

              <FormField
                id="client-contact-email"
                label="Contact Email"
                required
                error={errors.contactEmail?.message}
              >
                <Input
                  id="client-contact-email"
                  type="email"
                  placeholder="contact@company.example"
                  disabled={isSubmitting}
                  aria-invalid={errors.contactEmail ? 'true' : 'false'}
                  {...register('contactEmail')}
                />
              </FormField>

              <FormField
                id="client-contact-phone"
                label="Phone"
                required
                error={errors.contactPhone?.message}
              >
                <Input
                  id="client-contact-phone"
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  disabled={isSubmitting}
                  aria-invalid={errors.contactPhone ? 'true' : 'false'}
                  {...register('contactPhone')}
                />
              </FormField>

              <FormField
                id="client-owner"
                label="Account Owner"
                required
                error={errors.accountOwner?.message}
              >
                <Input
                  id="client-owner"
                  placeholder="Owner name or ID"
                  disabled={isSubmitting}
                  aria-invalid={errors.accountOwner ? 'true' : 'false'}
                  {...register('accountOwner')}
                />
              </FormField>

              <FormField
                id="client-status"
                label="Status"
                required
                error={errors.status?.message}
              >
                <Select
                  id="client-status"
                  disabled={isSubmitting}
                  aria-invalid={errors.status ? 'true' : 'false'}
                  {...register('status')}
                >
                  {CLIENT_STATUS_OPTIONS.map((status: ClientStatus) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id="client-city"
                label="Country / Location"
                error={errors.city?.message}
              >
                <Input
                  id="client-city"
                  placeholder="e.g. India"
                  disabled={isSubmitting}
                  {...register('city')}
                />
              </FormField>
            </div>

            <FormField
              id="client-notes"
              label="Account Notes"
              error={errors.notes?.message}
            >
              <Textarea
                id="client-notes"
                placeholder="Key onboarding requirements or preferences..."
                disabled={isSubmitting}
                aria-invalid={errors.notes ? 'true' : 'false'}
                {...register('notes')}
              />
            </FormField>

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
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{isEditMode ? 'Update Client' : 'Save Client'}</span>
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
        title="Discard client changes?"
        description="You have unsaved entries in this client form. Discard them and close?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          setSubmitError(null)
          reset(toClientFormValues(editingClient))
          onOpenChange(false)
        }}
      />
    </>
  )
}
