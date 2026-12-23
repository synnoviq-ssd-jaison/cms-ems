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
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
import { EmptyState } from '@/components/shared/EmptyState'
import { FormField } from '@/components/shared/FormField'
import { LoadingState } from '@/components/shared/LoadingState'
import { ACTIVITY_CHANNEL_OPTIONS } from '@/modules/crm/constants/crm.constants'
import {
  useCreateLeadActivityMutation,
  useLeadActivities,
} from '@/modules/crm/hooks/useLeadActivities'
import {
  createLeadActivitySchema,
  formatActivityChannelLabel,
  type ActivityChannel,
} from '@/modules/crm/schemas/lead-activities.schemas'

const CHANNEL_ICONS: Record<string, typeof Phone> = {
  Call: Phone,
  Email: Mail,
  Meeting: Calendar,
  'Internal Note': StickyNote,
}

function formatActivityTimestamp(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) return isoTimestamp
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed)
}

export interface CommunicationHistorySectionProps {
  leadId: string
  leadLabel: string
}

export function CommunicationHistorySection({
  leadId,
  leadLabel,
}: CommunicationHistorySectionProps) {
  const activitiesQuery = useLeadActivities(leadId)
  const createActivityMutation = useCreateLeadActivityMutation()

  const [formOpen, setFormOpen] = useState(false)
  const [channel, setChannel] = useState<ActivityChannel>('Call')
  const [summary, setSummary] = useState('')
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const sortedActivities = useMemo(() => {
    const items = activitiesQuery.data ?? []
    return [...items].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )
  }, [activitiesQuery.data])

  const openForm = () => {
    setSummaryError(null)
    setSubmitError(null)
    setFeedback(null)
    setFormOpen(true)
  }

  const handleCancel = () => {
    if (createActivityMutation.isPending) return
    setFormOpen(false)
    setSummary('')
    setSummaryError(null)
    setSubmitError(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (createActivityMutation.isPending) return

    const parsed = createLeadActivitySchema.safeParse({
      lead_id: leadId,
      channel,
      summary,
    })

    if (!parsed.success) {
      setSummaryError(
        parsed.error.issues[0]?.message ?? 'Enter a valid activity summary.',
      )
      return
    }

    setSummaryError(null)
    setSubmitError(null)

    try {
      await createActivityMutation.mutateAsync(parsed.data)
      setSummary('')
      setFormOpen(false)
      setFeedback(`Logged ${channel} activity for ${leadLabel}.`)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to log lead activity.',
      )
    }
  }

  return (
    <section aria-label="Communication history" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Communication History ({sortedActivities.length})
        </h3>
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
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {formOpen ? (
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-busy={createActivityMutation.isPending}
          className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5"
        >
          <FormField id={`comm-channel-${leadId}`} label="Activity Type" required>
            <Select
              id={`comm-channel-${leadId}`}
              value={channel}
              disabled={createActivityMutation.isPending}
              onChange={(event) =>
                setChannel(event.target.value as ActivityChannel)
              }
            >
              {ACTIVITY_CHANNEL_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            id={`comm-summary-${leadId}`}
            label="Description / Notes"
            required
            error={summaryError ?? undefined}
          >
            <Textarea
              id={`comm-summary-${leadId}`}
              value={summary}
              disabled={createActivityMutation.isPending}
              aria-invalid={summaryError ? 'true' : 'false'}
              onChange={(event) => {
                setSummary(event.target.value)
                if (summaryError) setSummaryError(null)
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
              disabled={createActivityMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createActivityMutation.isPending}
            >
              {createActivityMutation.isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Activity</span>
              )}
            </Button>
          </div>
        </form>
      ) : null}

      {activitiesQuery.isLoading ? (
        <LoadingState label="Loading communication history..." rows={2} />
      ) : activitiesQuery.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <span>
            {activitiesQuery.error instanceof Error
              ? activitiesQuery.error.message
              : 'Failed to load communication history.'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void activitiesQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : sortedActivities.length === 0 ? (
        <EmptyState
          title="No communication history yet"
          description={`Log a Call, Email, Meeting, or Internal Note for ${leadLabel}.`}
        />
      ) : (
        <ol className="space-y-2.5">
          {sortedActivities.map((entry) => {
            const displayChannel = formatActivityChannelLabel(entry.channel)
            const Icon = CHANNEL_ICONS[displayChannel] ?? StickyNote
            return (
              <li
                key={entry.id}
                className="rounded-lg border border-border bg-background p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="secondary" className="gap-1">
                    <Icon aria-hidden="true" className="size-3" />
                    <span>{displayChannel}</span>
                  </Badge>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formatActivityTimestamp(entry.created_at)}
                  </span>
                </div>
                <p className="mt-2 leading-relaxed text-foreground">
                  {entry.summary}
                </p>
                <p
                  className="mt-1.5 font-mono text-[10px] text-muted-foreground"
                  title={entry.actor_id}
                >
                  Actor: {formatId(entry.actor_id, ID_PREFIXES.EMPLOYEE)}
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
