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
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import type { Lead } from '@/modules/crm/types/crm.types'
import {
  classifyFollowUpDate,
  formatIsoDateDisplay,
  getLocalTodayIsoDate,
  isValidIsoDate,
} from '@/modules/crm/utils/date.utils'

export interface FollowUpManagementSectionProps {
  onInspectLead: (lead: Lead) => void
}

interface FollowUpRowProps {
  lead: Lead
  bucket: 'overdue' | 'today' | 'upcoming'
  onInspectLead: (lead: Lead) => void
  onUpdateDate: (leadId: string, nextDate: string) => Promise<void>
}

function FollowUpRow({
  lead,
  bucket,
  onInspectLead,
  onUpdateDate,
}: FollowUpRowProps) {
  const [isEditingDate, setIsEditingDate] = useState(false)
  const [draftDate, setDraftDate] = useState(lead.followUpDate)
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
      await onUpdateDate(lead.id, draftDate)
      setIsEditingDate(false)
    } catch (err) {
      setDateError(
        err instanceof Error ? err.message : 'Unable to update follow-up date.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-foreground">{lead.leadName}</p>
          <span className="text-xs text-muted-foreground">
            ({lead.companyName})
          </span>
          <StatusBadge label={lead.stage} />
          <StatusBadge label={lead.status} />
          {bucket === 'overdue' ? (
            <Badge variant="destructive">Overdue</Badge>
          ) : bucket === 'today' ? (
            <Badge variant="warning">Due Today</Badge>
          ) : (
            <Badge variant="info">Upcoming</Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Scheduled: {formatIsoDateDisplay(lead.followUpDate)} · Owner: {lead.owner}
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
                aria-label={`New follow-up date for ${lead.leadName}`}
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
                setDraftDate(lead.followUpDate)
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
                setDraftDate(lead.followUpDate)
                setDateError(null)
                setIsEditingDate(true)
              }}
            >
              <Calendar aria-hidden="true" className="size-3.5" />
              <span>Reschedule</span>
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
  const { leads, updateLeadFollowUpDate } = useCrmStore()

  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const todayIso = getLocalTodayIsoDate()

  const { overdueLeads, todayLeads, upcomingLeads } = useMemo(() => {
    const active = leads
      .filter(
        (lead) =>
          lead.status !== 'Closed' &&
          lead.stage !== 'Won' &&
          lead.stage !== 'Lost',
      )
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))

    const overdue: Lead[] = []
    const today: Lead[] = []
    const upcoming: Lead[] = []

    for (const lead of active) {
      const bucket = classifyFollowUpDate(lead.followUpDate, todayIso)
      if (bucket === 'overdue') overdue.push(lead)
      else if (bucket === 'today') today.push(lead)
      else upcoming.push(lead)
    }

    return {
      overdueLeads: overdue,
      todayLeads: today,
      upcomingLeads: upcoming,
    }
  }, [leads, todayIso])

  const handleUpdateDate = async (leadId: string, nextDate: string) => {
    await new Promise((resolve) => setTimeout(resolve, 250))
    const updated = updateLeadFollowUpDate(leadId, nextDate)
    if (!updated) {
      throw new Error('Could not update follow-up date in local CRM state.')
    }
    setFeedback(
      `Rescheduled follow-up for "${updated.leadName}" to ${formatIsoDateDisplay(nextDate)} (local CRM state only).`,
    )
  }

  const handleRefresh = async () => {
    if (isRefreshing) return
    setLoadError(null)
    setIsRefreshing(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 300))
    } catch {
      setLoadError('Unable to refresh follow-up schedule.')
    } finally {
      setIsRefreshing(false)
    }
  }

  if (isRefreshing) {
    return <LoadingState label="Refreshing follow-up schedule..." rows={4} />
  }

  return (
    <div className="space-y-6">
      {/* UI Reminders Banner */}
      <div
        role="note"
        className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5 text-xs">
          <BellRing aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground" />
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">
              UI Follow-up Reminders ({overdueLeads.length} overdue ·{' '}
              {todayLeads.length} due today · {upcomingLeads.length} upcoming)
            </p>
            <p className="text-muted-foreground">
              Reminders are calculated in the browser from local synthetic lead
              dates ({formatIsoDateDisplay(todayIso)}). Email, SMS, and push
              notifications are not connected.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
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

      {loadError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleRefresh}>
            Retry
          </Button>
        </div>
      ) : null}

      {/* Overdue Follow-ups */}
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
              Active leads whose scheduled follow-up date is earlier than today
            </CardDescription>
          </div>
          <Badge variant={overdueLeads.length > 0 ? 'destructive' : 'muted'}>
            {overdueLeads.length}
          </Badge>
        </CardHeader>
        <CardContent>
          {overdueLeads.length === 0 ? (
            <EmptyState
              title="No overdue follow-ups"
              description="All active leads have today or future follow-up dates."
            />
          ) : (
            <ul className="space-y-2.5">
              {overdueLeads.map((lead) => (
                <FollowUpRow
                  key={lead.id}
                  lead={lead}
                  bucket="overdue"
                  onInspectLead={onInspectLead}
                  onUpdateDate={handleUpdateDate}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Today's Follow-ups */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Clock aria-hidden="true" className="size-4 text-amber-600" />
              <span>Today&apos;s Follow-ups</span>
            </CardTitle>
            <CardDescription>
              Active leads scheduled for {formatIsoDateDisplay(todayIso)}
            </CardDescription>
          </div>
          <Badge variant={todayLeads.length > 0 ? 'warning' : 'muted'}>
            {todayLeads.length}
          </Badge>
        </CardHeader>
        <CardContent>
          {todayLeads.length === 0 ? (
            <EmptyState
              title="Nothing scheduled for today"
              description="No active leads have a follow-up scheduled for today."
            />
          ) : (
            <ul className="space-y-2.5">
              {todayLeads.map((lead) => (
                <FollowUpRow
                  key={lead.id}
                  lead={lead}
                  bucket="today"
                  onInspectLead={onInspectLead}
                  onUpdateDate={handleUpdateDate}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Upcoming Follow-ups */}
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
              Active leads scheduled for upcoming dates
            </CardDescription>
          </div>
          <Badge variant={upcomingLeads.length > 0 ? 'info' : 'muted'}>
            {upcomingLeads.length}
          </Badge>
        </CardHeader>
        <CardContent>
          {upcomingLeads.length === 0 ? (
            <EmptyState
              title="No upcoming follow-ups"
              description="Schedule a future follow-up date on an active lead to see it here."
            />
          ) : (
            <ul className="space-y-2.5">
              {upcomingLeads.map((lead) => (
                <FollowUpRow
                  key={lead.id}
                  lead={lead}
                  bucket="upcoming"
                  onInspectLead={onInspectLead}
                  onUpdateDate={handleUpdateDate}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
