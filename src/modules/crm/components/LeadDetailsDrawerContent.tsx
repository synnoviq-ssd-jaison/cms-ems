import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  ArrowUpRight,
  Building2,
  Calendar,
  FolderGit2,
  Globe,
  Pencil,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/shared/LoadingState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { AttachmentUploader } from '@/components/shared/AttachmentUploader'
import { formatUserAttribution } from '@/lib/user-attribution'
import { useUserAttributionDirectory } from '@/modules/users/hooks/useEmployeeDirectory'
import { LEAD_STAGE_LABELS } from '@/modules/crm/constants/crm.constants'
import { useClients } from '@/modules/crm/hooks/useClients'
import { useLead } from '@/modules/crm/hooks/useLeads'
import { CommunicationHistorySection } from '@/modules/crm/components/CommunicationHistorySection'
import { ProposalSection } from '@/modules/crm/components/ProposalSection'
import {
  categorizeFollowUp,
  getKolkataDateString,
  isLeadStalled,
} from '@/modules/crm/services/followups.service'
import type { LeadRecord } from '@/modules/crm/services/leads.service'
import { formatIsoDateDisplay } from '@/modules/crm/utils/date.utils'

export interface LeadDetailsDrawerContentProps {
  leadId: string
  onEditLead: (lead: LeadRecord) => void
  onConvertLead: (lead: LeadRecord) => void
  onArchiveLead?: (lead: LeadRecord) => void
}

export function LeadDetailsDrawerContent({
  leadId,
  onEditLead,
  onConvertLead,
  onArchiveLead,
}: LeadDetailsDrawerContentProps) {
  const leadQuery = useLead(leadId)
  const clientsQuery = useClients({ includeArchived: true })
  const attributionQuery = useUserAttributionDirectory()
  const attributionById = useMemo(
    () => new Map((attributionQuery.data ?? []).map((item) => [item.id, item])),
    [attributionQuery.data],
  )
  const lead = leadQuery.data

  if (leadQuery.isLoading) {
    return <LoadingState label="Loading lead details..." rows={3} />
  }

  if (leadQuery.isError) {
    return (
      <div className="space-y-3 text-xs text-destructive">
        <p>
          {leadQuery.error instanceof Error
            ? leadQuery.error.message
            : 'Unable to load lead details.'}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void leadQuery.refetch()}
        >
          Retry
        </Button>
      </div>
    )
  }

  if (!lead) {
    return (
      <p className="text-xs text-muted-foreground">
        Select a lead from the table to inspect details, proposal info, and
        communication history.
      </p>
    )
  }

  const linkedClient = lead.client_id
    ? (clientsQuery.data ?? []).find((client) => client.id === lead.client_id)
    : undefined

  const bucket = categorizeFollowUp(lead.next_followup_at)
  const stalled = isLeadStalled(lead)
  const isClosedStage = lead.stage === 'won' || lead.stage === 'lost'

  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={LEAD_STAGE_LABELS[lead.stage]} />
          {!isClosedStage && bucket === 'overdue' ? (
            <Badge variant="destructive">Overdue</Badge>
          ) : !isClosedStage && bucket === 'today' ? (
            <Badge variant="warning">Due Today</Badge>
          ) : stalled ? (
            <Badge variant="warning">Stalled</Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEditLead(lead)}
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>Edit</span>
          </Button>
          {lead.stage !== 'lost' ? (
            <Button
              type="button"
              size="sm"
              onClick={() => onConvertLead(lead)}
            >
              <FolderGit2 aria-hidden="true" className="size-3.5" />
              <span>Convert to Project</span>
            </Button>
          ) : null}
          {onArchiveLead ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => onArchiveLead(lead)}
            >
              <Archive aria-hidden="true" className="size-3.5" />
              <span>Archive</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <User aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span className="font-medium">{lead.prospect_name}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <span className="inline-flex items-center gap-2 truncate">
            <Building2 aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">
              {linkedClient?.companyName ?? 'Unlinked prospect'}
            </span>
          </span>
          {linkedClient ? (
            <Link
              to={`/clients?q=${encodeURIComponent(linkedClient.companyName)}`}
              className="inline-flex shrink-0 items-center gap-0.5 font-medium text-primary hover:underline"
            >
              <span>View Client</span>
              <ArrowUpRight aria-hidden="true" className="size-3" />
            </Link>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Globe aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{lead.country || 'No country recorded'}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            Follow-up:{' '}
            {lead.next_followup_at
              ? formatIsoDateDisplay(getKolkataDateString(lead.next_followup_at))
              : 'Not scheduled'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
        <div className="rounded-lg border border-border p-2.5">
          <p className="text-muted-foreground">Source</p>
          <p className="mt-0.5 font-medium text-foreground">
            {lead.source || '—'}
          </p>
        </div>
        <div className="rounded-lg border border-border p-2.5">
          <p className="text-muted-foreground">Assigned By</p>
          <p className="mt-0.5 font-medium text-foreground">
            {formatUserAttribution(
              lead.assigned_by ?? lead.owner_id,
              attributionById,
              'N/A',
            )}
          </p>
        </div>
        <div className="rounded-lg border border-border p-2.5">
          <p className="text-muted-foreground">Assigned To</p>
          <p className="mt-0.5 font-medium text-foreground">
            {formatUserAttribution(lead.owner_id, attributionById, 'N/A')}
          </p>
        </div>
      </div>

      {lead.contact_email || lead.contact_phone ? (
        <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-border p-2.5">
            <p className="text-muted-foreground">Contact Email</p>
            <p className="mt-0.5 truncate font-medium text-foreground">
              {lead.contact_email || '—'}
            </p>
          </div>
          <div className="rounded-lg border border-border p-2.5">
            <p className="text-muted-foreground">Contact Number</p>
            <p className="mt-0.5 font-medium text-foreground tabular-nums">
              {lead.contact_phone || '—'}
            </p>
          </div>
        </div>
      ) : null}

      {lead.next_action || lead.outcome ? (
        <div className="space-y-2 rounded-lg border border-border p-3 text-xs">
          {lead.next_action ? (
            <div>
              <p className="font-medium text-foreground">Next Action</p>
              <p className="mt-0.5 text-muted-foreground">{lead.next_action}</p>
            </div>
          ) : null}
          {lead.outcome ? (
            <div>
              <p className="font-medium text-foreground">Outcome / Notes</p>
              <p className="mt-0.5 leading-relaxed text-muted-foreground">
                {lead.outcome}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <AttachmentUploader
        entityType="lead"
        entityId={lead.id}
        title="Lead Attachments & Links"
        readOnly
        compact
      />

      <ProposalSection key={lead.id} lead={lead} />

      <CommunicationHistorySection
        key={lead.id}
        leadId={lead.id}
        leadLabel={`${lead.title} (${lead.prospect_name})`}
      />
    </div>
  )
}
