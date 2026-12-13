import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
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
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import {
  LEAD_SOURCE_OPTIONS,
  LEAD_STAGE_OPTIONS,
  LEAD_STATUS_OPTIONS,
} from '@/modules/crm/services/crm.mock'
import type {
  Lead,
  LeadFormInput,
  LeadStage,
  LeadStatus,
} from '@/modules/crm/types/crm.types'
import {
  addDaysToIsoDate,
  getLocalTodayIsoDate,
  isValidIsoDate,
} from '@/modules/crm/utils/date.utils'

const leadStageSchema = z.enum([
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Won',
  'Lost',
])

const leadStatusSchema = z.enum(['Open', 'Follow-up Due', 'On Hold', 'Closed'])

const leadFormSchema = z.object({
  leadName: z.string().trim().min(2, 'Lead contact name is required.'),
  clientId: z.string().optional(),
  companyName: z.string().trim().min(2, 'Associated client or company name is required.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required.')
    .pipe(z.email('Enter a valid email address.')),
  phone: z.string().trim().min(7, 'Enter a valid phone number.'),
  source: z.string().trim().min(1, 'Lead source is required.'),
  owner: z.string().trim().min(2, 'Lead owner is required.'),
  stage: leadStageSchema,
  status: leadStatusSchema,
  followUpDate: z
    .string()
    .min(1, 'Follow-up date is required.')
    .refine((value) => isValidIsoDate(value), 'Enter a valid calendar date (YYYY-MM-DD).'),
  summary: z
    .string()
    .trim()
    .min(4, 'Add a brief summary of the lead inquiry.')
    .max(500, 'Summary must be 500 characters or fewer.'),
})

function buildDefaultLeadValues(): LeadFormInput {
  return {
    leadName: '',
    clientId: '',
    companyName: '',
    email: '',
    phone: '',
    source: LEAD_SOURCE_OPTIONS[0],
    owner: '',
    stage: 'New',
    status: 'Open',
    followUpDate: addDaysToIsoDate(getLocalTodayIsoDate(), 3),
    summary: '',
  }
}

function toFormValues(lead: Lead | null): LeadFormInput {
  if (!lead) return buildDefaultLeadValues()
  return {
    leadName: lead.leadName,
    clientId: lead.clientId ?? '',
    companyName: lead.companyName,
    email: lead.email,
    phone: lead.phone,
    source: lead.source,
    owner: lead.owner,
    stage: lead.stage,
    status: lead.status,
    followUpDate: lead.followUpDate,
    summary: lead.summary,
  }
}

export interface LeadFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingLead: Lead | null
  onSave: (values: LeadFormInput, editingLeadId?: string) => void
}

export function LeadFormDialog({
  open,
  onOpenChange,
  editingLead,
  onSave,
}: LeadFormDialogProps) {
  const { clients } = useCrmStore()
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isEditMode = editingLead !== null

  const {
    register,
    control,
    setValue,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<LeadFormInput>({
    resolver: zodResolver(leadFormSchema),
    mode: 'onTouched',
    defaultValues: toFormValues(editingLead),
  })

  const selectedClientId = useWatch({ control, name: 'clientId' }) ?? ''

  useEffect(() => {
    if (open) {
      reset(toFormValues(editingLead))
    }
  }, [open, editingLead, reset])

  const handleClientSelectChange = (nextClientId: string) => {
    setValue('clientId', nextClientId, { shouldDirty: true })
    if (nextClientId) {
      const matched = clients.find((client) => client.id === nextClientId)
      if (matched) {
        setValue('companyName', matched.companyName, {
          shouldDirty: true,
          shouldValidate: true,
        })
      }
    }
  }

  const handleCloseAttempt = (nextOpen: boolean) => {
    if (isSubmitting) return
    if (!nextOpen && isDirty) {
      setDiscardConfirmOpen(true)
      return
    }
    if (!nextOpen) {
      setSubmitError(null)
      reset(toFormValues(editingLead))
    }
    onOpenChange(nextOpen)
  }

  const handleReset = () => {
    setSubmitError(null)
    reset(toFormValues(editingLead))
  }

  const onSubmit = async (values: LeadFormInput) => {
    setSubmitError(null)
    try {
      await new Promise((resolve) => setTimeout(resolve, 250))
      onSave(values, editingLead?.id)
      onOpenChange(false)
    } catch {
      setSubmitError('Unable to save lead changes in local demo state.')
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{isEditMode ? 'Edit Lead' : 'Add Lead'}</DialogTitle>
            <DialogDescription>
              {isEditMode
                ? `Update ${editingLead.leadName} (${editingLead.companyName}) in local UI state.`
                : 'Create a synthetic lead entry in local UI state. No external notifications are sent.'}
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
                id="lead-name"
                label="Lead Contact Name"
                required
                error={errors.leadName?.message}
              >
                <Input
                  id="lead-name"
                  placeholder="e.g. Jordan Rivera"
                  disabled={isSubmitting}
                  aria-invalid={errors.leadName ? 'true' : 'false'}
                  {...register('leadName')}
                />
              </FormField>

              <FormField
                id="lead-client-link"
                label="Associated Client (Optional)"
                hint="Link to an existing CRM client or enter a prospect company."
              >
                <Select
                  id="lead-client-link"
                  value={selectedClientId}
                  disabled={isSubmitting}
                  onChange={(event) => handleClientSelectChange(event.target.value)}
                >
                  <option value="">Prospect / Unlinked Company</option>
                  {clients
                    .filter((client) => !client.isArchived)
                    .map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.companyName}
                      </option>
                    ))}
                </Select>
              </FormField>

              <FormField
                id="lead-company"
                label="Client / Company Name"
                required
                error={errors.companyName?.message}
              >
                <Input
                  id="lead-company"
                  placeholder="e.g. Meridian Freight"
                  disabled={isSubmitting}
                  aria-invalid={errors.companyName ? 'true' : 'false'}
                  {...register('companyName')}
                />
              </FormField>

              <FormField
                id="lead-owner"
                label="Lead Owner"
                required
                error={errors.owner?.message}
              >
                <Input
                  id="lead-owner"
                  placeholder="e.g. Maya Lin"
                  disabled={isSubmitting}
                  aria-invalid={errors.owner ? 'true' : 'false'}
                  {...register('owner')}
                />
              </FormField>

              <FormField
                id="lead-email"
                label="Email"
                required
                error={errors.email?.message}
              >
                <Input
                  id="lead-email"
                  type="email"
                  placeholder="lead@company-example.test"
                  disabled={isSubmitting}
                  aria-invalid={errors.email ? 'true' : 'false'}
                  {...register('email')}
                />
              </FormField>

              <FormField
                id="lead-phone"
                label="Phone"
                required
                error={errors.phone?.message}
              >
                <Input
                  id="lead-phone"
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  disabled={isSubmitting}
                  aria-invalid={errors.phone ? 'true' : 'false'}
                  {...register('phone')}
                />
              </FormField>

              <FormField
                id="lead-stage"
                label="Pipeline Stage"
                required
                hint="Tracks progression from New to Won/Lost."
                error={errors.stage?.message}
              >
                <Select
                  id="lead-stage"
                  disabled={isSubmitting}
                  aria-invalid={errors.stage ? 'true' : 'false'}
                  {...register('stage')}
                >
                  {LEAD_STAGE_OPTIONS.map((stage: LeadStage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id="lead-status"
                label="Operational Status"
                required
                hint="Distinct from stage; tracks follow-up state."
                error={errors.status?.message}
              >
                <Select
                  id="lead-status"
                  disabled={isSubmitting}
                  aria-invalid={errors.status ? 'true' : 'false'}
                  {...register('status')}
                >
                  {LEAD_STATUS_OPTIONS.map((status: LeadStatus) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id="lead-follow-up"
                label="Next Follow-up Date"
                required
                hint="Stored as YYYY-MM-DD local calendar date."
                error={errors.followUpDate?.message}
              >
                <Input
                  id="lead-follow-up"
                  type="date"
                  disabled={isSubmitting}
                  aria-invalid={errors.followUpDate ? 'true' : 'false'}
                  {...register('followUpDate')}
                />
              </FormField>

              <FormField
                id="lead-source"
                label="Lead Source"
                required
                error={errors.source?.message}
              >
                <Select
                  id="lead-source"
                  disabled={isSubmitting}
                  aria-invalid={errors.source ? 'true' : 'false'}
                  {...register('source')}
                >
                  {LEAD_SOURCE_OPTIONS.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            <FormField
              id="lead-summary"
              label="Lead Summary"
              required
              error={errors.summary?.message}
            >
              <Textarea
                id="lead-summary"
                placeholder="Context on needs, scope, and requested next steps..."
                disabled={isSubmitting}
                aria-invalid={errors.summary ? 'true' : 'false'}
                {...register('summary')}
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
                      <span>Saving locally...</span>
                    </>
                  ) : (
                    <span>{isEditMode ? 'Update Lead' : 'Save Lead'}</span>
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
        title="Discard lead changes?"
        description="You have unsaved changes in this lead form. Discard them and close?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          setSubmitError(null)
          reset(toFormValues(editingLead))
          onOpenChange(false)
        }}
      />
    </>
  )
}
