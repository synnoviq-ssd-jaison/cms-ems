import { Link } from 'react-router-dom'
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Mail,
  MapPin,
  Pencil,
  Phone,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import { CommunicationHistorySection } from '@/modules/crm/components/CommunicationHistorySection'
import type { Client } from '@/modules/crm/types/crm.types'

export interface ClientDetailsDrawerContentProps {
  clientId: string
  onEditClient: (client: Client) => void
  onRequestArchive: (client: Client) => void
  onRestoreClient: (client: Client) => void
}

export function ClientDetailsDrawerContent({
  clientId,
  onEditClient,
  onRequestArchive,
  onRestoreClient,
}: ClientDetailsDrawerContentProps) {
  const { clients, leads } = useCrmStore()
  const client = clients.find((item) => item.id === clientId)

  if (!client) {
    return (
      <p className="text-xs text-muted-foreground">
        Select a client from the list to view full details and local history.
      </p>
    )
  }

  const relatedLeads = leads.filter(
    (lead) =>
      lead.clientId === client.id ||
      lead.companyName.toLowerCase() === client.companyName.toLowerCase(),
  )

  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={client.status} />
          {client.isArchived ? (
            <Badge variant="muted">Archived</Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEditClient(client)}
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>Edit</span>
          </Button>
          {client.isArchived ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRestoreClient(client)}
            >
              <ArchiveRestore aria-hidden="true" className="size-3.5" />
              <span>Restore</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => onRequestArchive(client)}
            >
              <Archive aria-hidden="true" className="size-3.5" />
              <span>Archive</span>
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <User aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span className="font-medium">{client.contactName}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Mail aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{client.contactEmail}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{client.contactPhone}</span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{client.city}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Industry</p>
          <p className="mt-1 font-medium text-foreground">{client.industry}</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Account Owner</p>
          <p className="mt-1 font-medium text-foreground">{client.accountOwner}</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Active Projects</p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {client.activeProjectsCount}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Added Date</p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {client.createdAt}
          </p>
        </div>
      </div>

      <div className="space-y-1.5 rounded-lg border border-border p-3.5 text-xs">
        <p className="font-medium text-foreground">Notes (Synthetic)</p>
        <p className="leading-relaxed text-muted-foreground">
          {client.notes || 'No notes recorded for this sample client.'}
        </p>
      </div>

      {/* Related Leads Navigation */}
      <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium text-foreground">
            Associated Leads ({relatedLeads.length})
          </p>
          <Link
            to={`/leads?q=${encodeURIComponent(client.companyName)}`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <span>Open in Leads</span>
            <ArrowUpRight aria-hidden="true" className="size-3" />
          </Link>
        </div>
        {relatedLeads.length === 0 ? (
          <p className="text-muted-foreground">
            No leads linked to {client.companyName}.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {relatedLeads.map((lead) => (
              <li
                key={lead.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/20 px-2.5 py-1.5"
              >
                <span className="truncate font-medium text-foreground">
                  {lead.leadName}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <StatusBadge label={lead.stage} />
                  <StatusBadge label={lead.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CommunicationHistorySection
        entityType="client"
        entityId={client.id}
        entityLabel={client.companyName}
        communications={client.communications}
      />
    </div>
  )
}
