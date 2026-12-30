import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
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
import { PhoneInput } from '@/components/shared/PhoneInput'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { AttachmentUploader } from '@/components/shared/AttachmentUploader'
import type { DraftAttachment } from '@/lib/attachments'
import { optionalPhoneSchema } from '@/lib/phone'
import {
  LEAD_SOURCE_OPTIONS,
  LEAD_STAGE_LABELS,
  LEAD_STAGE_OPTIONS,
} from '@/modules/crm/constants/crm.constants'
import { useClients } from '@/modules/crm/hooks/useClients'
import { useAuth } from '@/modules/auth'
import { useDirectoryEmployees } from '@/modules/users/hooks/useEmployeeDirectory'
import {
  leadStageSchema,
  type CreateLeadPayload,
  type DbLeadStage,
  type UpdateLeadPayload,
} from '@/modules/crm/schemas/leads.schemas'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'
import type { LeadRecord } from '@/modules/crm/services/leads.service'
import { isValidIsoDate } from '@/modules/crm/utils/date.utils'

const leadFormFieldsSchema = z.object({
  title: z.string().trim().min(2, 'Lead title must be at least 2 characters.'),
  prospect_name: z
    .string()
    .trim()
    .min(2, 'Prospect name must be at least 2 characters.'),
  contact_email: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || z.string().email().safeParse(val).success,
      'Enter a valid email address.',
    ),
  contact_phone: optionalPhoneSchema('IN'),
  client_id: z.string().optional(),
  country: z.string().trim().optional(),
  source: z.string().trim().optional(),
  stage: leadStageSchema,
  owner_id: z.string().uuid('Select a responsible employee.'),
  followup_date: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || isValidIsoDate(val),
      'Enter a valid calendar date (YYYY-MM-DD).',
    ),
  followup_time: z
    .string()
    .trim()
    .regex(/^(\d{2}:\d{2})?$/, 'Time must be HH:MM.'),
  next_action: z.string().trim().optional(),
  outcome: z.string().trim().optional(),
})

type LeadFormInput = z.input<typeof leadFormFieldsSchema>
type LeadFormFields = z.infer<typeof leadFormFieldsSchema>

function getKolkataTimeString(value: string | null): string {
  if (!value) return '09:00'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '09:00'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

function toFormValues(lead: LeadRecord | null, defaultOwnerId: string = ''): LeadFormInput {
  if (!lead) {
    return {
      title: '',
      prospect_name: '',
      contact_email: '',
      contact_phone: '',
      client_id: '',
      country: '',
      source: LEAD_SOURCE_OPTIONS[0],
      stage: 'new',
      owner_id: defaultOwnerId,
      followup_date: '',
      followup_time: '09:00',
      next_action: '',
      outcome: '',
    }
  }
  return {
    title: lead.title,
    prospect_name: lead.prospect_name,
    contact_email: lead.contact_email ?? '',
    contact_phone: lead.contact_phone ?? '',
    client_id: lead.client_id ?? '',
    country: lead.country ?? '',
    source: lead.source ?? '',
    stage: lead.stage,
    owner_id: lead.owner_id,
    followup_date: lead.next_followup_at
      ? getKolkataDateString(lead.next_followup_at)
      : '',
    followup_time: getKolkataTimeString(lead.next_followup_at),
    next_action: lead.next_action ?? '',
    outcome: lead.outcome ?? '',
  }
}

function toKolkataTimestamp(dateStr: string, timeStr: string): string | null {
  const trimmed = dateStr.trim()
  if (!trimmed) return null
  const normalizedTime = /^\d{2}:\d{2}$/.test(timeStr.trim()) ? timeStr.trim() : '09:00'
  return `${trimmed}T${normalizedTime}:00+05:30`
}

export interface LeadFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingLead: LeadRecord | null
  onSave: (
    payload: CreateLeadPayload | UpdateLeadPayload,
    editingLeadId?: string,
    draftAttachments?: DraftAttachment[],
  ) => Promise<void>
}

export function LeadFormDialog({
  open,
  onOpenChange,
  editingLead,
  onSave,
}: LeadFormDialogProps) {
  const { user } = useAuth()
  const employeesQuery = useDirectoryEmployees({ status: 'active' })
  const eligibleOwners = (employeesQuery.data ?? []).filter((emp) => emp.is_active)
  const clientsQuery = useClients({ includeArchived: true })
  const clients = (clientsQuery.data ?? []).filter(
    (client) => !client.isArchived || client.id === editingLead?.client_id,
  )
  const customSourceOption =
    editingLead?.source && !LEAD_SOURCE_OPTIONS.includes(editingLead.source)
      ? editingLead.source
      : null

  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [draftAttachments, setDraftAttachments] = useState<DraftAttachment[]>([])
  const isEditMode = editingLead !== null

  const {
    register,
    control,
    setValue,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<LeadFormInput, unknown, LeadFormFields>({
    resolver: zodResolver(leadFormFieldsSchema),
    mode: 'onTouched',
    defaultValues: toFormValues(editingLead, user?.id ?? ''),
  })

  const selectedClientId = useWatch({ control, name: 'client_id' }) ?? ''

  useEffect(() => {
    if (open) {
      reset(toFormValues(editingLead, user?.id ?? ''))
      setDraftAttachments([])
    }
  }, [open, editingLead, reset, user?.id])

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

  const onSubmit = async (values: LeadFormFields) => {
    setSubmitError(null)
    try {
      const payload: CreateLeadPayload = {
        title: values.title.trim(),
        prospect_name: values.prospect_name.trim(),
        contact_email: values.contact_email.trim() || null,
        contact_phone: values.contact_phone?.trim() || null,
        client_id: values.client_id ? values.client_id : null,
        country: values.country?.trim() || null,
        source: values.source?.trim() || null,
        stage: values.stage,
        owner_id: values.owner_id,
        next_followup_at: toKolkataTimestamp(values.followup_date, values.followup_time),
        next_action: values.next_action?.trim() || null,
        outcome: values.outcome?.trim() || null,
      }
      await onSave(payload, editingLead?.id, draftAttachments)
      setDraftAttachments([])
      reset(toFormValues(editingLead))
      onOpenChange(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save lead record.',
      )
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
                ? `Update ${editingLead.title} (${editingLead.prospect_name}).`
                : 'Create a new lead record in the CRM pipeline.'}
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
                id="lead-title"
                label="Lead Title"
                required
                error={errors.title?.message}
              >
                <Input
                  id="lead-title"
                  placeholder="e.g. ERP Portal Rollout"
                  disabled={isSubmitting}
                  aria-invalid={errors.title ? 'true' : 'false'}
                  {...register('title')}
                />
              </FormField>

              <FormField
                id="lead-prospect-name"
                label="Prospect Name"
                required
                error={errors.prospect_name?.message}
              >
                <Input
                  id="lead-prospect-name"
                  placeholder="e.g. Jordan Rivera"
                  disabled={isSubmitting}
                  aria-invalid={errors.prospect_name ? 'true' : 'false'}
                  {...register('prospect_name')}
                />
              </FormField>

              <FormField
                id="lead-client-link"
                label="Associated Client (Optional)"
                hint="Link to an existing client account."
              >
                <Select
                  id="lead-client-link"
                  value={selectedClientId}
                  disabled={isSubmitting || clientsQuery.isLoading}
                  onChange={(event) => {
                    setValue('client_id', event.target.value, {
                      shouldDirty: true,
                    })
                  }}
                >
                  <option value="">Prospect / No linked client</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.isArchived
                        ? `${client.companyName} (Archived)`
                        : client.companyName}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id="lead-country"
                label="Country"
                error={errors.country?.message}
              >
                <Input
                  id="lead-country"
                  placeholder="e.g. India"
                  disabled={isSubmitting}
                  {...register('country')}
                />
              </FormField>

              <FormField
                id="lead-contact-email"
                label="Contact Email"
                error={errors.contact_email?.message}
              >
                <Input
                  id="lead-contact-email"
                  type="email"
                  placeholder="contact@company.example"
                  disabled={isSubmitting}
                  aria-invalid={errors.contact_email ? 'true' : 'false'}
                  {...register('contact_email')}
                />
              </FormField>

              <FormField
                id="lead-contact-phone"
                label="Contact Number"
                error={errors.contact_phone?.message}
              >
                <Controller
                  name="contact_phone"
                  control={control}
                  render={({ field }) => (
                    <PhoneInput
                      id="lead-contact-phone"
                      name={field.name}
                      value={field.value ?? ''}
                      onChange={(nextValue) => field.onChange(nextValue)}
                      onBlur={field.onBlur}
                      disabled={isSubmitting}
                      aria-invalid={errors.contact_phone ? 'true' : 'false'}
                    />
                  )}
                />
              </FormField>

              <FormField
                id="lead-stage"
                label="Lead Stage"
                required
                error={errors.stage?.message}
              >
                <Select
                  id="lead-stage"
                  disabled={isSubmitting}
                  aria-invalid={errors.stage ? 'true' : 'false'}
                  {...register('stage')}
                >
                  {LEAD_STAGE_OPTIONS.map((stage: DbLeadStage) => (
                    <option key={stage} value={stage}>
                      {LEAD_STAGE_LABELS[stage]}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id="lead-source"
                label="Lead Source"
                error={errors.source?.message}
              >
                <Select
                  id="lead-source"
                  disabled={isSubmitting}
                  {...register('source')}
                >
                  <option value="">Select source</option>
                  {customSourceOption ? (
                    <option value={customSourceOption}>{customSourceOption}</option>
                  ) : null}
                  {LEAD_SOURCE_OPTIONS.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id="lead-owner"
                label="Responsible Employee"
                required
                error={errors.owner_id?.message}
              >
                <Select
                  id="lead-owner"
                  disabled={isSubmitting}
                  aria-invalid={errors.owner_id ? 'true' : 'false'}
                  {...register('owner_id')}
                >
                  <option value="">Select employee</option>
                  {eligibleOwners.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.department})
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id="lead-follow-up"
                label="Next Follow-up Date"
                hint="Scheduled in Asia/Kolkata calendar date."
                error={errors.followup_date?.message}
              >
                <Input
                  id="lead-follow-up"
                  type="date"
                  disabled={isSubmitting}
                  aria-invalid={errors.followup_date ? 'true' : 'false'}
                  {...register('followup_date')}
                />
              </FormField>

              <FormField
                id="lead-follow-up-time"
                label="Follow-up Time (IST)"
                error={errors.followup_time?.message}
              >
                <Input
                  id="lead-follow-up-time"
                  type="time"
                  disabled={isSubmitting}
                  aria-invalid={errors.followup_time ? 'true' : 'false'}
                  {...register('followup_time')}
                />
              </FormField>

              <FormField
                id="lead-next-action"
                label="Next Action"
                error={errors.next_action?.message}
              >
                <Input
                  id="lead-next-action"
                  placeholder="e.g. Schedule discovery call"
                  disabled={isSubmitting}
                  {...register('next_action')}
                />
              </FormField>
            </div>

            <FormField
              id="lead-outcome"
              label="Outcome / Notes"
              error={errors.outcome?.message}
            >
              <Textarea
                id="lead-outcome"
                placeholder="Notes on requirements, status, or outcome..."
                disabled={isSubmitting}
                {...register('outcome')}
              />
            </FormField>

            <AttachmentUploader
              entityType="lead"
              entityId={editingLead?.id}
              drafts={draftAttachments}
              onDraftsChange={setDraftAttachments}
              title="Lead Documents & Links"
              compact
            />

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
