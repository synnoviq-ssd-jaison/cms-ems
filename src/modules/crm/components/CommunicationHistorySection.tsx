import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquarePlus,
  Phone,
  StickyNote,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/shared/EmptyState'
import { FormField } from '@/components/shared/FormField'
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import { COMMUNICATION_CHANNELS } from '@/modules/crm/services/crm.mock'
import type {
  CommunicationChannel,
  CommunicationEntityType,
  CrmCommunication,
} from '@/modules/crm/types/crm.types'
import {
  formatDateTimeDisplay,
  getLocalCurrentDateTimeInput,
  isValidLocalDateTime,
  normalizeDateTimeKey,
} from '@/modules/crm/utils/date.utils'

const CHANNEL_ICONS: Record<CommunicationChannel, typeof Phone> = {
  Call: Phone,
  Email: Mail,
  Meeting: Calendar,
  Note: StickyNote,
}

export interface CommunicationHistorySectionProps {
  entityType: CommunicationEntityType
  entityId: string
  entityLabel: string
  communications: readonly CrmCommunication[]
}

export function CommunicationHistorySection({
  entityType,
  entityId,
  entityLabel,
  communications,
}: CommunicationHistorySectionProps) {
  const { addCommunication } = useCrmStore()

  const [formOpen, setFormOpen] = useState(false)
  const [channel, setChannel] = useState<CommunicationChannel>('Call')
  const [occurredAt, setOccurredAt] = useState(() => getLocalCurrentDateTimeInput())
  const [summary, setSummary] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{
    occurredAt?: string
    summary?: string
  }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const sortedCommunications = useMemo(() => {
    return [...communications].sort((a, b) =>
      normalizeDateTimeKey(b.occurredAt).localeCompare(
        normalizeDateTimeKey(a.occurredAt),
      ),
    )
  }, [communications])

  const openForm = () => {
    setOccurredAt(getLocalCurrentDateTimeInput())
    setFieldErrors({})
    setSubmitError(null)
    setFeedback(null)
    setFormOpen(true)
  }

  const handleCancel = () => {
    if (isSaving) return
    setFormOpen(false)
    setSummary('')
    setFieldErrors({})
    setSubmitError(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSaving) return

    const errors: { occurredAt?: string; summary?: string } = {}
    if (!isValidLocalDateTime(occurredAt)) {
      errors.occurredAt = 'Enter a valid local date and time.'
    }
    const trimmedSummary = summary.trim()
    if (trimmedSummary.length < 3) {
      errors.summary = 'Enter at least 3 characters describing the communication.'
    } else if (trimmedSummary.length > 500) {
      errors.summary = 'Description must be 500 characters or fewer.'
    }

    if (errors.occurredAt || errors.summary) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setSubmitError(null)
    setIsSaving(true)

    try {
      await new Promise((resolve) => setTimeout(resolve, 250))
      addCommunication(entityType, entityId, {
        channel,
        occurredAt,
        summary: trimmedSummary,
        author: 'Workspace User',
      })
      setSummary('')
      setFormOpen(false)
      setFeedback(
        `Logged ${channel} entry for ${entityLabel} in local synthetic history only.`,
      )
    } catch {
      setSubmitError('Unable to add local communication entry. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section aria-label="Communication history" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Communication History ({sortedCommunications.length})
          </h3>
          <Badge variant="outline">Local Synthetic</Badge>
        </div>
        {!formOpen ? (
          <Button type="button" variant="outline" size="sm" onClick={openForm}>
            <MessageSquarePlus aria-hidden="true" className="size-3.5" />
            <span>Add Activity</span>
          </Button>
        ) : null}
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-[11px] text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-200"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {formOpen ? (
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-busy={isSaving}
          className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              Log Communication ({entityLabel})
            </p>
            <Badge variant="outline">Local Demo Only</Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id={`comm-channel-${entityId}`} label="Activity Type" required>
              <Select
                id={`comm-channel-${entityId}`}
                value={channel}
                disabled={isSaving}
                onChange={(event) =>
                  setChannel(event.target.value as CommunicationChannel)
                }
              >
                {COMMUNICATION_CHANNELS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              id={`comm-datetime-${entityId}`}
              label="Date & Time"
              required
              error={fieldErrors.occurredAt}
            >
              <Input
                id={`comm-datetime-${entityId}`}
                type="datetime-local"
                value={occurredAt}
                disabled={isSaving}
                aria-invalid={fieldErrors.occurredAt ? 'true' : 'false'}
                onChange={(event) => {
                  setOccurredAt(event.target.value)
                  if (fieldErrors.occurredAt) {
                    setFieldErrors((prev) => ({ ...prev, occurredAt: undefined }))
                  }
                }}
              />
            </FormField>
          </div>

          <FormField
            id={`comm-summary-${entityId}`}
            label="Description / Notes"
            required
            hint="Stored locally in browser memory only; does not send emails or external messages."
            error={fieldErrors.summary}
          >
            <Textarea
              id={`comm-summary-${entityId}`}
              value={summary}
              disabled={isSaving}
              aria-invalid={fieldErrors.summary ? 'true' : 'false'}
              onChange={(event) => {
                setSummary(event.target.value)
                if (fieldErrors.summary) {
                  setFieldErrors((prev) => ({ ...prev, summary: undefined }))
                }
              }}
              placeholder="Summarize the call, email, meeting, or internal note..."
              className="min-h-16"
            />
          </FormField>

          {submitError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancel}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Entry</span>
              )}
            </Button>
          </div>
        </form>
      ) : null}

      {sortedCommunications.length === 0 ? (
        <EmptyState
          title="No communication history yet"
          description={`Log a local Call, Email, Meeting, or Note entry for ${entityLabel}.`}
        />
      ) : (
        <ol className="space-y-2.5">
          {sortedCommunications.map((entry) => {
            const Icon = CHANNEL_ICONS[entry.channel]
            return (
              <li
                key={entry.id}
                className="rounded-lg border border-border bg-background p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="secondary" className="gap-1">
                    <Icon aria-hidden="true" className="size-3" />
                    <span>{entry.channel}</span>
                  </Badge>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formatDateTimeDisplay(entry.occurredAt)}
                  </span>
                </div>
                <p className="mt-2 leading-relaxed text-foreground">
                  {entry.summary}
                </p>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {entityLabel} · {entry.author} (local synthetic record)
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
