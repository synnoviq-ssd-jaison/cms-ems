import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Building2,
  Calendar,
  FolderGit2,
  Mail,
  Pencil,
  Phone,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import { CommunicationHistorySection } from '@/modules/crm/components/CommunicationHistorySection'
import { ProposalSection } from '@/modules/crm/components/ProposalSection'
import type { Lead } from '@/modules/crm/types/crm.types'
import {
  classifyFollowUpDate,
  formatIsoDateDisplay,
} from '@/modules/crm/utils/date.utils'

export interface LeadDetailsDrawerContentProps {
  leadId: string
  onEditLead: (lead: Lead) => void
  onConvertLead: (lead: Lead) => void
}

export function LeadDetailsDrawerContent({
  leadId,
  onEditLead,
  onConvertLead,
}: LeadDetailsDrawerContentProps) {
  const { leads, clients } = useCrmStore()
  const lead = leads.find((item) => item.id === leadId)

  if (!lead) {
    return (
      <p className="text-xs text-muted-foreground">
        Select a lead from the table to inspect details, proposal info, and local
        history.
      </p>
    )
  }

  const linkedClient = lead.clientId
    ? clients.find((client) => client.id === lead.clientId)
    : clients.find(
        (client) =>
          client.companyName.toLowerCase() === lead.companyName.toLowerCase(),
      )

  const followUpBucket = classifyFollowUpDate(lead.followUpDate)

  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={lead.stage} />
          <StatusBadge label={lead.status} />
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onConvertLead(lead)}
          >
            <FolderGit2 aria-hidden="true" className="size-3.5" />
            <span>Convert to Project</span>
          </Button>
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <User aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span className="font-medium">{lead.leadName}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <span className="inline-flex items-center gap-2 truncate">
            <Building2 aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">{lead.companyName}</span>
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
          <Mail aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{lead.email}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{lead.phone}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <Calendar aria-hidden="true" className="size-3.5 shrink-0" />
            <span>Follow-up: {formatIsoDateDisplay(lead.followUpDate)}</span>
          </span>
          {followUpBucket === 'overdue' && lead.status !== 'Closed' ? (
            <Badge variant="destructive">Overdue</Badge>
          ) : followUpBucket === 'today' && lead.status !== 'Closed' ? (
            <Badge variant="warning">Today</Badge>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg border border-border p-2.5">
          <p className="text-muted-foreground">Owner</p>
          <p className="mt-0.5 font-medium text-foreground">{lead.owner}</p>
        </div>
        <div className="rounded-lg border border-border p-2.5">
          <p className="text-muted-foreground">Source</p>
          <p className="mt-0.5 font-medium text-foreground">{lead.source}</p>
        </div>
      </div>

      <div className="space-y-1 rounded-lg border border-border p-3 text-xs">
        <p className="font-medium text-foreground">Summary</p>
        <p className="leading-relaxed text-muted-foreground">{lead.summary}</p>
      </div>

      <ProposalSection lead={lead} />

      <CommunicationHistorySection
        entityType="lead"
        entityId={lead.id}
        entityLabel={`${lead.leadName} (${lead.companyName})`}
        communications={lead.communications}
      />
    </div>
  )
}
