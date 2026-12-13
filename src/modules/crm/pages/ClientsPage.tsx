import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Building2,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/shared/PageHeader'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import { CLIENT_STATUS_OPTIONS } from '@/modules/crm/services/crm.mock'
import { ClientFormDialog } from '@/modules/crm/components/ClientFormDialog'
import { ClientDetailsDrawerContent } from '@/modules/crm/components/ClientDetailsDrawerContent'
import type {
  Client,
  ClientFormInput,
  ClientStatus,
} from '@/modules/crm/types/crm.types'

type ClientStatusFilter = 'All' | ClientStatus
type ArchiveScopeFilter = 'active_only' | 'archived_only' | 'all'

const STATUS_FILTER_OPTIONS: readonly FilterOption<ClientStatusFilter>[] = [
  { label: 'All statuses', value: 'All' },
  ...CLIENT_STATUS_OPTIONS.map((status) => ({ label: status, value: status })),
]

const ARCHIVE_SCOPE_OPTIONS: readonly FilterOption<ArchiveScopeFilter>[] = [
  { label: 'Active clients', value: 'active_only' },
  { label: 'Archived clients', value: 'archived_only' },
  { label: 'All records', value: 'all' },
]

export function ClientsPage() {
  const {
    clients,
    addClient,
    updateClient,
    archiveClient,
    restoreClient,
  } = useCrmStore()
  const { openDrawer } = useLayoutContext()
  const [searchParams, setSearchParams] = useSearchParams()

  const searchQuery = searchParams.get('q') ?? ''
  const [statusFilter, setStatusFilter] = useState<ClientStatusFilter>('All')
  const [archiveScope, setArchiveScope] =
    useState<ArchiveScopeFilter>('active_only')
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null)

  const [formDialogOpen, setFormDialogOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<Client | null>(null)

  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  const handleSearchChange = useCallback(
    (value: string) => {
      const next = new URLSearchParams(searchParams)
      if (value) {
        next.set('q', value)
      } else {
        next.delete('q')
      }
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  const openAddDialog = useCallback(() => {
    setEditingClient(null)
    setFormDialogOpen(true)
  }, [])

  const openEditDialog = useCallback((client: Client) => {
    setEditingClient(client)
    setFormDialogOpen(true)
  }, [])

  const handleRestoreClient = useCallback(
    (client: Client) => {
      const restored = restoreClient(client.id)
      if (restored) {
        setFeedbackMessage(
          `Restored "${restored.companyName}" to active CRM list (local demo state).`,
        )
      }
    },
    [restoreClient],
  )

  const handleSelectClient = useCallback(
    (client: Client) => {
      setSelectedClientId(client.id)
      openDrawer({
        title: client.companyName,
        subtitle: `${client.id} · Synthetic Client Profile`,
        content: (
          <ClientDetailsDrawerContent
            clientId={client.id}
            onEditClient={openEditDialog}
            onRequestArchive={setArchiveTarget}
            onRestoreClient={handleRestoreClient}
          />
        ),
      })
    },
    [openDrawer, openEditDialog, handleRestoreClient],
  )

  const handleSaveClient = (
    values: ClientFormInput,
    editingClientId?: string,
  ) => {
    if (editingClientId) {
      const updated = updateClient(editingClientId, values)
      if (updated) {
        setFeedbackMessage(
          `Updated "${updated.companyName}" in local CRM state (not persisted to a database).`,
        )
        handleSelectClient(updated)
      }
      return
    }

    const created = addClient(values)
    setFeedbackMessage(
      `Added "${created.companyName}" to local CRM state. No backend API was called.`,
    )
    handleSelectClient(created)
  }

  const handleConfirmArchive = () => {
    if (!archiveTarget) return
    const archived = archiveClient(archiveTarget.id)
    if (archived) {
      setFeedbackMessage(
        `Archived "${archived.companyName}" in local CRM state. Switch to "Archived clients" filter to view or restore.`,
      )
    }
    setArchiveTarget(null)
  }

  const handleRefreshDemo = async () => {
    if (isRefreshing) return
    setLoadError(null)
    setIsRefreshing(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 350))
    } catch {
      setLoadError('Unable to refresh local synthetic client list.')
    } finally {
      setIsRefreshing(false)
    }
  }

  const filteredClients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return clients.filter((client) => {
      if (archiveScope === 'active_only' && client.isArchived) return false
      if (archiveScope === 'archived_only' && !client.isArchived) return false
      if (statusFilter !== 'All' && client.status !== statusFilter) return false
      if (!query) return true
      return (
        client.companyName.toLowerCase().includes(query) ||
        client.contactName.toLowerCase().includes(query) ||
        client.contactEmail.toLowerCase().includes(query) ||
        client.contactPhone.toLowerCase().includes(query) ||
        client.industry.toLowerCase().includes(query) ||
        client.accountOwner.toLowerCase().includes(query)
      )
    })
  }, [clients, searchQuery, statusFilter, archiveScope])

  const resetFilters = () => {
    handleSearchChange('')
    setStatusFilter('All')
    setArchiveScope('active_only')
  }

  const columns: readonly DataTableColumn<Client>[] = [
    {
      key: 'company',
      header: 'Company',
      cell: (client) => (
        <div className="min-w-44">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-medium text-foreground">{client.companyName}</p>
            {client.isArchived ? <Badge variant="muted">Archived</Badge> : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {client.industry} · {client.city}
          </p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Primary Contact',
      cell: (client) => (
        <div className="min-w-44">
          <p className="text-foreground">{client.contactName}</p>
          <p className="text-xs text-muted-foreground">{client.contactEmail}</p>
          <p className="text-[11px] text-muted-foreground">{client.contactPhone}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      cell: (client) => (
        <span className="whitespace-nowrap text-foreground">
          {client.accountOwner}
        </span>
      ),
    },
    {
      key: 'projects',
      header: 'Projects',
      cell: (client) => (
        <span className="tabular-nums text-muted-foreground">
          {client.activeProjectsCount}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (client) => <StatusBadge label={client.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (client) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              handleSelectClient(client)
            }}
            aria-label={`View ${client.companyName}`}
          >
            <Eye aria-hidden="true" className="size-3.5" />
            <span>View</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              openEditDialog(client)
            }}
            aria-label={`Edit ${client.companyName}`}
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>Edit</span>
          </Button>
          {client.isArchived ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(event) => {
                event.stopPropagation()
                handleRestoreClient(client)
              }}
              aria-label={`Restore ${client.companyName}`}
            >
              <ArchiveRestore aria-hidden="true" className="size-3.5" />
              <span>Restore</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(event) => {
                event.stopPropagation()
                setArchiveTarget(client)
              }}
              aria-label={`Archive ${client.companyName}`}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Archive aria-hidden="true" className="size-3.5" />
              <span>Archive</span>
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="Manage client organizations, primary contacts, statuses, and local communication logs."
        badge={<Badge variant="warning">Local Demo State</Badge>}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleRefreshDemo}
              disabled={isRefreshing}
            >
              <RefreshCw
                aria-hidden="true"
                className={isRefreshing ? 'size-4 animate-spin' : 'size-4'}
              />
              <span>Refresh</span>
            </Button>
            <Button type="button" onClick={openAddDialog}>
              <Plus aria-hidden="true" className="size-4" />
              <span>Add Client</span>
            </Button>
          </>
        }
      />

      <div
        role="note"
        className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
      >
        <span className="font-medium text-foreground">Synthetic CRM State:</span>{' '}
        Client records, edits, archives, and activity logs run in local browser
        memory until backend CRM tables are integrated.
      </div>

      {feedbackMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefreshDemo}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {/* Filter toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search by company, contact, email, phone, or owner..."
            ariaLabel="Search clients"
            className="lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <StatusFilter
              id="clients-status-filter"
              label="Status"
              value={statusFilter}
              options={STATUS_FILTER_OPTIONS}
              onChange={setStatusFilter}
            />
            <StatusFilter
              id="clients-archive-filter"
              label="Visibility"
              value={archiveScope}
              options={ARCHIVE_SCOPE_OPTIONS}
              onChange={setArchiveScope}
            />
            <span className="text-xs text-muted-foreground tabular-nums">
              {filteredClients.length} of {clients.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Clients table */}
      {isRefreshing ? (
        <LoadingState label="Refreshing client records..." rows={4} />
      ) : (
        <DataTable
          data={filteredClients}
          columns={columns}
          getRowKey={(client) => client.id}
          selectedKey={selectedClientId}
          onRowClick={handleSelectClient}
          caption="CRM client accounts using synthetic sample data"
          emptyState={
            <EmptyState
              icon={<Building2 className="size-5" />}
              title={
                clients.length === 0
                  ? 'No clients available'
                  : 'No matching clients'
              }
              description={
                clients.length === 0
                  ? 'Add a synthetic client record to start managing accounts.'
                  : 'No client accounts match the current search, status, or visibility filters.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {clients.length > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetFilters}
                    >
                      Reset filters
                    </Button>
                  ) : null}
                  <Button type="button" size="sm" onClick={openAddDialog}>
                    Add Client
                  </Button>
                </div>
              }
            />
          }
        />
      )}

      <ClientFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        editingClient={editingClient}
        onSaveClient={handleSaveClient}
      />

      <ConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null)
        }}
        title={
          archiveTarget
            ? `Archive "${archiveTarget.companyName}"?`
            : 'Archive client?'
        }
        description={
          archiveTarget
            ? `Archiving ${archiveTarget.companyName} (${archiveTarget.contactName}) moves it out of the active client list without permanently deleting the record. Changes apply to local demo state only.`
            : 'Archive this client in local demo state?'
        }
        confirmLabel="Confirm Archive"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleConfirmArchive}
      />
    </div>
  )
}
