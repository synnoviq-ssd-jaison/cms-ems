import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Mail,
  MapPin,
  Pencil,
  Phone,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { LEAD_STAGE_LABELS } from '@/modules/crm/constants/crm.constants'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
import { useClients } from '@/modules/crm/hooks/useClients'
import { useLeads } from '@/modules/crm/hooks/useLeads'
import type { Client } from '@/modules/crm/types/crm.types'
import { formatIsoDateDisplay } from '@/modules/crm/utils/date.utils'

export interface ClientDetailsDrawerContentProps {
  clientId: string
  onEditClient: (client: Client) => void
  onRequestArchive: (client: Client) => void
  onRestoreClient: (client: Client) => void
  isArchiving?: boolean
  isRestoring?: boolean
}

export function ClientDetailsDrawerContent({
  clientId,
  onEditClient,
  onRequestArchive,
  onRestoreClient,
  isArchiving = false,
  isRestoring = false,
}: ClientDetailsDrawerContentProps) {
  const clientsQuery = useClients({ includeArchived: true })
  const leadsQuery = useLeads()

  const client = (clientsQuery.data ?? []).find((item) => item.id === clientId)

  if (clientsQuery.isLoading) {
    return (
      <p className="text-xs text-muted-foreground">Loading client details...</p>
    )
  }

  if (clientsQuery.isError) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
      >
        <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          {clientsQuery.error instanceof Error
            ? clientsQuery.error.message
            : 'Failed to load client details.'}
        </span>
      </div>
    )
  }

  if (!client) {
    return (
      <p className="text-xs text-muted-foreground">
        Select a client from the list to view full details.
      </p>
    )
  }

  const relatedLeads = (leadsQuery.data ?? []).filter(
    (lead) => lead.client_id === client.id,
  )
  const isArchived = Boolean(client.isArchived)

  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge
            label={client.status}
            variant={isArchived ? 'muted' : 'success'}
          />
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
          {isArchived ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRestoring}
              onClick={() => onRestoreClient(client)}
            >
              <ArchiveRestore aria-hidden="true" className="size-3.5" />
              <span>{isRestoring ? 'Restoring...' : 'Restore'}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isArchiving}
              onClick={() => onRequestArchive(client)}
            >
              <Archive aria-hidden="true" className="size-3.5" />
              <span>{isArchiving ? 'Archiving...' : 'Archive'}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <User aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span className="font-medium">
            {client.contactName || 'No primary contact recorded'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Mail aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">
            {client.contactEmail || 'No email recorded'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">
            {client.contactPhone || 'No contact number recorded'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{client.city || 'No country/location recorded'}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Owner ID</p>
          <p
            className="mt-1 truncate font-mono text-[11px] font-medium text-foreground"
            title={client.accountOwner}
          >
            {formatId(client.accountOwner, ID_PREFIXES.EMPLOYEE)}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Created</p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {formatIsoDateDisplay(client.createdAt.slice(0, 10))}
          </p>
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium text-foreground">
            Associated Leads ({relatedLeads.length})
          </p>
          <Link
            to={`/leads?q=${encodeURIComponent(client.companyName)}`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <span>Open Leads</span>
            <ArrowUpRight aria-hidden="true" className="size-3" />
          </Link>
        </div>
        {leadsQuery.isLoading ? (
          <p className="text-muted-foreground">Loading linked leads...</p>
        ) : leadsQuery.isError ? (
          <p role="alert" className="text-destructive">
            {leadsQuery.error instanceof Error
              ? leadsQuery.error.message
              : 'Unable to load linked leads.'}
          </p>
        ) : relatedLeads.length === 0 ? (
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
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    {lead.title}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {lead.prospect_name}
                  </p>
                </div>
                <StatusBadge label={LEAD_STAGE_LABELS[lead.stage]} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
