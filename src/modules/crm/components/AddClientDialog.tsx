import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, RotateCcw } from 'lucide-react'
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
import { CLIENT_STATUS_OPTIONS } from '@/modules/crm/services/crm.mock'
import type {
  Client,
  ClientStatus,
  CreateClientInput,
} from '@/modules/crm/types/crm.types'

const clientStatusSchema = z.enum(['Active', 'Onboarding', 'At Risk', 'Inactive'])

const addClientSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, 'Company name must be at least 2 characters.'),
  contactName: z
    .string()
    .trim()
    .min(2, 'Primary contact name is required.'),
  contactEmail: z
    .string()
    .trim()
    .min(1, 'Contact email is required.')
    .pipe(z.email('Enter a valid email address.')),
  contactPhone: z
    .string()
    .trim()
    .min(7, 'Enter a valid contact phone number.'),
  industry: z.string().trim().min(2, 'Industry is required.'),
  accountOwner: z.string().trim().min(2, 'Account owner is required.'),
  status: clientStatusSchema,
  city: z.string().trim(),
  notes: z.string().trim().max(400, 'Notes must be 400 characters or fewer.'),
})

const DEFAULT_VALUES: CreateClientInput = {
  companyName: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  industry: '',
  accountOwner: '',
  status: 'Onboarding',
  city: '',
  notes: '',
}

export interface AddClientDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onClientCreated: (client: Client) => void
  onCreateClient: (input: CreateClientInput) => Client | Promise<Client>
}

export function AddClientDialog({
  open,
  onOpenChange,
  onClientCreated,
  onCreateClient,
}: AddClientDialogProps) {
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CreateClientInput>({
    resolver: zodResolver(addClientSchema),
    mode: 'onTouched',
    defaultValues: DEFAULT_VALUES,
  })

  const handleCloseAttempt = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !isSubmitting) {
      setDiscardConfirmOpen(true)
      return
    }
    if (!nextOpen) {
      reset(DEFAULT_VALUES)
    }
    onOpenChange(nextOpen)
  }

  const handleReset = () => {
    reset(DEFAULT_VALUES)
  }

  const onSubmit = async (values: CreateClientInput) => {
    setSubmitError(null)
    try {
      const created = await onCreateClient(values)
      reset(DEFAULT_VALUES)
      onClientCreated(created)
      onOpenChange(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to add client. Please try again.',
      )
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Add Client</DialogTitle>
            <DialogDescription>
              Create a synthetic client entry in local UI state. No backend record is
              written.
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
                  placeholder="contact@company-example.test"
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
                  placeholder="e.g. Maya Lin"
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
                label="City / Region"
                error={errors.city?.message}
              >
                <Input
                  id="client-city"
                  placeholder="e.g. Chicago, IL"
                  {...register('city')}
                />
              </FormField>
            </div>

            <FormField
              id="client-notes"
              label="Account Notes"
              hint="Optional context stored in local session memory only."
              error={errors.notes?.message}
            >
              <Textarea
                id="client-notes"
                placeholder="Key onboarding requirements or preferences..."
                aria-invalid={errors.notes ? 'true' : 'false'}
                {...register('notes')}
              />
            </FormField>

            {submitError ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {submitError}
              </p>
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
                      <span>Saving locally...</span>
                    </>
                  ) : (
                    <span>Save Client</span>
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
        title="Discard client draft?"
        description="You have unsaved entries in the Add Client form. Discard them and close?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          reset(DEFAULT_VALUES)
          onOpenChange(false)
        }}
      />
    </>
  )
}
