import { useMemo, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  PauseCircle,
  RefreshCw,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { LEAD_STAGE_LABELS } from '@/modules/crm/constants/crm.constants'
import { useClients } from '@/modules/crm/hooks/useClients'
import {
  useFollowUpSummary,
  useUpdateLeadFollowUpMutation,
} from '@/modules/crm/hooks/useFollowups'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'
import type { LeadRecord } from '@/modules/crm/services/leads.service'
import {
  formatIsoDateDisplay,
  isValidIsoDate,
} from '@/modules/crm/utils/date.utils'

export interface FollowUpManagementSectionProps {
  onInspectLead: (lead: LeadRecord) => void
}

interface FollowUpRowProps {
  lead: LeadRecord
  clientName?: string
  bucket: 'overdue' | 'today' | 'upcoming' | 'stalled'
  onInspectLead: (lead: LeadRecord) => void
  onUpdateFollowUp: (
    leadId: string,
    nextFollowupAt: string | null,
    nextAction?: string | null,
  ) => Promise<void>
}

function FollowUpRow({
  lead,
  clientName,
  bucket,
  onInspectLead,
  onUpdateFollowUp,
}: FollowUpRowProps) {
  const getCurrentDate = () =>
    lead.next_followup_at
      ? getKolkataDateString(lead.next_followup_at)
      : getKolkataDateString(new Date())

  const [isEditingDate, setIsEditingDate] = useState(false)
  const [draftDate, setDraftDate] = useState(getCurrentDate)
  const [draftAction, setDraftAction] = useState(lead.next_action ?? '')
  const [dateError, setDateError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSaving) return

    if (!isValidIsoDate(draftDate)) {
      setDateError('Enter a valid calendar date (YYYY-MM-DD).')
      return
    }

    setDateError(null)
    setIsSaving(true)
    try {
      await onUpdateFollowUp(
        lead.id,
        `${draftDate}T09:00:00+05:30`,
        draftAction.trim() || null,
      )
      setIsEditingDate(false)
    } catch (err) {
      setDateError(
        err instanceof Error ? err.message : 'Unable to update follow-up.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-foreground">{lead.title}</p>
          <span className="text-xs text-muted-foreground">
            {lead.prospect_name}
            {clientName ? ` · ${clientName}` : ''}
          </span>
          <StatusBadge label={LEAD_STAGE_LABELS[lead.stage]} />
          {bucket === 'overdue' ? (
            <Badge variant="destructive">Overdue</Badge>
          ) : bucket === 'today' ? (
            <Badge variant="warning">Due Today</Badge>
          ) : bucket === 'stalled' ? (
            <Badge variant="warning">Stalled</Badge>
          ) : (
            <Badge variant="info">Upcoming</Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {lead.next_followup_at
            ? `Scheduled: ${formatIsoDateDisplay(getKolkataDateString(lead.next_followup_at))}`
            : 'No follow-up scheduled'}
          {lead.next_action ? ` · Next: ${lead.next_action}` : ''}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isEditingDate ? (
          <form
            onSubmit={handleSave}
            noValidate
            className="flex flex-wrap items-start gap-2"
          >
            <div className="space-y-1">
              <Input
                type="date"
                aria-label={`Follow-up date for ${lead.title}`}
                value={draftDate}
                disabled={isSaving}
                onChange={(event) => {
                  setDraftDate(event.target.value)
                  if (dateError) setDateError(null)
                }}
                className="h-8 w-40 text-xs"
              />
              {dateError ? (
                <p role="alert" className="text-[11px] font-medium text-destructive">
                  {dateError}
                </p>
              ) : null}
            </div>
            <Input
              aria-label={`Next action for ${lead.title}`}
              value={draftAction}
              placeholder="Next action (optional)"
              disabled={isSaving}
              onChange={(event) => setDraftAction(event.target.value)}
              className="h-8 w-44 text-xs"
            />
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? (
                <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
              ) : (
                'Save'
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => {
                setIsEditingDate(false)
                setDraftDate(getCurrentDate())
                setDraftAction(lead.next_action ?? '')
                setDateError(null)
              }}
            >
              Cancel
            </Button>
          </form>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraftDate(getCurrentDate())
                setDraftAction(lead.next_action ?? '')
                setDateError(null)
                setIsEditingDate(true)
              }}
            >
              <Calendar aria-hidden="true" className="size-3.5" />
              <span>{lead.next_followup_at ? 'Reschedule' : 'Schedule'}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onInspectLead(lead)}
            >
              <Eye aria-hidden="true" className="size-3.5" />
              <span>View</span>
            </Button>
          </>
        )}
      </div>
    </li>
  )
}

export function FollowUpManagementSection({
  onInspectLead,
}: FollowUpManagementSectionProps) {
  const followUpQuery = useFollowUpSummary()
  const clientsQuery = useClients({ includeArchived: true })
  const updateFollowUpMutation = useUpdateLeadFollowUpMutation()

  const [feedback, setFeedback] = useState<string | null>(null)

  const clientNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const client of clientsQuery.data ?? []) {
      map.set(client.id, client.companyName)
    }
    return map
  }, [clientsQuery.data])

  const [todayDisplay] = useState(() =>
    formatIsoDateDisplay(getKolkataDateString(new Date())),
  )
  const { summary } = followUpQuery

  const handleUpdateFollowUp = async (
    leadId: string,
    nextFollowupAt: string | null,
    nextAction?: string | null,
  ) => {
    const updated = await updateFollowUpMutation.mutateAsync({
      id: leadId,
      nextFollowupAt,
      nextAction,
    })
    setFeedback(
      nextFollowupAt
        ? `Updated follow-up for "${updated.title}" to ${formatIsoDateDisplay(getKolkataDateString(nextFollowupAt))}.`
        : `Cleared follow-up date for "${updated.title}".`,
    )
  }

  if (followUpQuery.isLoading) {
    return <LoadingState label="Loading follow-up schedule..." rows={4} />
  }

  return (
    <div className="space-y-6">
      <div
        role="note"
        className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5 text-xs">
          <BellRing aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground" />
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">
              Follow-up Reminders ({summary.counts.overdue} overdue ·{' '}
              {summary.counts.today} due today · {summary.counts.upcoming}{' '}
              upcoming · {summary.counts.stalled} stalled)
            </p>
            <p className="text-muted-foreground">
              Categorized in Asia/Kolkata business date ({todayDisplay}).
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={followUpQuery.isFetching}
          onClick={() => void followUpQuery.refetch()}
        >
          <RefreshCw
            aria-hidden="true"
            className={
              followUpQuery.isFetching ? 'size-3.5 animate-spin' : 'size-3.5'
            }
          />
          <span>Refresh</span>
        </Button>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-medium underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {followUpQuery.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {followUpQuery.error instanceof Error
                ? followUpQuery.error.message
                : 'Unable to load follow-up schedule.'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void followUpQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle
                aria-hidden="true"
                className="size-4 text-destructive"
              />
              <span>Overdue Follow-ups</span>
            </CardTitle>
            <CardDescription>
              Open leads with scheduled follow-ups earlier than today
            </CardDescription>
          </div>
          <Badge variant={summary.counts.overdue > 0 ? 'destructive' : 'muted'}>
            {summary.counts.overdue}
          </Badge>
        </CardHeader>
        <CardContent>
          {summary.overdue.length === 0 ? (
            <EmptyState
              title="No overdue follow-ups"
              description="All active leads are on schedule."
            />
          ) : (
            <ul className="space-y-2.5">
              {summary.overdue.map((lead) => (
                <FollowUpRow
                  key={lead.id}
                  lead={lead}
                  clientName={
                    lead.client_id
                      ? clientNameById.get(lead.client_id)
                      : undefined
                  }
                  bucket="overdue"
                  onInspectLead={onInspectLead}
                  onUpdateFollowUp={handleUpdateFollowUp}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Clock aria-hidden="true" className="size-4 text-amber-600" />
              <span>Today&apos;s Follow-ups</span>
            </CardTitle>
            <CardDescription>
              Open leads scheduled for {todayDisplay}
            </CardDescription>
          </div>
          <Badge variant={summary.counts.today > 0 ? 'warning' : 'muted'}>
            {summary.counts.today}
          </Badge>
        </CardHeader>
        <CardContent>
          {summary.today.length === 0 ? (
            <EmptyState
              title="Nothing scheduled for today"
              description="No open leads have a follow-up scheduled for today."
            />
          ) : (
            <ul className="space-y-2.5">
              {summary.today.map((lead) => (
                <FollowUpRow
                  key={lead.id}
                  lead={lead}
                  clientName={
                    lead.client_id
                      ? clientNameById.get(lead.client_id)
                      : undefined
                  }
                  bucket="today"
                  onInspectLead={onInspectLead}
                  onUpdateFollowUp={handleUpdateFollowUp}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <CalendarClock
                aria-hidden="true"
                className="size-4 text-sky-600"
              />
              <span>Upcoming Follow-ups</span>
            </CardTitle>
            <CardDescription>
              Open leads scheduled for future dates
            </CardDescription>
          </div>
          <Badge variant={summary.counts.upcoming > 0 ? 'info' : 'muted'}>
            {summary.counts.upcoming}
          </Badge>
        </CardHeader>
        <CardContent>
          {summary.upcoming.length === 0 ? (
            <EmptyState
              title="No upcoming follow-ups"
              description="Schedule a future follow-up date on an active lead to see it here."
            />
          ) : (
            <ul className="space-y-2.5">
              {summary.upcoming.map((lead) => (
                <FollowUpRow
                  key={lead.id}
                  lead={lead}
                  clientName={
                    lead.client_id
                      ? clientNameById.get(lead.client_id)
                      : undefined
                  }
                  bucket="upcoming"
                  onInspectLead={onInspectLead}
                  onUpdateFollowUp={handleUpdateFollowUp}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {summary.stalled.length > 0 ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <PauseCircle
                  aria-hidden="true"
                  className="size-4 text-amber-600"
                />
                <span>Stalled Leads (No Follow-up Set)</span>
              </CardTitle>
              <CardDescription>
                Open leads with no scheduled follow-up and no updates in 7+ days
              </CardDescription>
            </div>
            <Badge variant="warning">{summary.counts.stalled}</Badge>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {summary.stalled.map((lead) => (
                <FollowUpRow
                  key={lead.id}
                  lead={lead}
                  clientName={
                    lead.client_id
                      ? clientNameById.get(lead.client_id)
                      : undefined
                  }
                  bucket="stalled"
                  onInspectLead={onInspectLead}
                  onUpdateFollowUp={handleUpdateFollowUp}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
