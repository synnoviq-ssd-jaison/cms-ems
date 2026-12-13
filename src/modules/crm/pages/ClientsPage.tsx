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
import { CLIENT_STATUS_OPTIONS } from '@/modules/crm/constants/crm.constants'
import {
  useArchiveClientMutation,
  useClients,
  useCreateClientMutation,
  useRestoreClientMutation,
  useUpdateClientMutation,
} from '@/modules/crm/hooks/useClients'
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

  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const clientsQuery = useClients({
    search: searchQuery,
    status: statusFilter,
    includeArchived: archiveScope !== 'active_only',
  })
  const createClientMutation = useCreateClientMutation()
  const updateClientMutation = useUpdateClientMutation()
  const archiveClientMutation = useArchiveClientMutation()
  const restoreClientMutation = useRestoreClientMutation()

  const clients = useMemo(() => clientsQuery.data ?? [], [clientsQuery.data])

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
    setActionError(null)
    setEditingClient(null)
    setFormDialogOpen(true)
  }, [])

  const openEditDialog = useCallback((client: Client) => {
    setActionError(null)
    setEditingClient(client)
    setFormDialogOpen(true)
  }, [])

  const handleRestoreClient = useCallback(
    async (client: Client) => {
      setActionError(null)
      setFeedbackMessage(null)
      try {
        await restoreClientMutation.mutateAsync(client.id)
        setFeedbackMessage(`Restored "${client.companyName}" to active clients.`)
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Unable to restore client.',
        )
      }
    },
    [restoreClientMutation],
  )

  const handleSelectClient = useCallback(
    (client: Client) => {
      setSelectedClientId(client.id)
      openDrawer({
        title: client.companyName,
        subtitle: `${client.city || 'Client'} · ${client.status}`,
        content: (
          <ClientDetailsDrawerContent
            clientId={client.id}
            onEditClient={openEditDialog}
            onRequestArchive={setArchiveTarget}
            onRestoreClient={handleRestoreClient}
            isArchiving={archiveClientMutation.isPending}
            isRestoring={restoreClientMutation.isPending}
          />
        ),
      })
    },
    [
      openDrawer,
      openEditDialog,
      handleRestoreClient,
      archiveClientMutation.isPending,
      restoreClientMutation.isPending,
    ],
  )

  const handleSaveClient = async (
    values: ClientFormInput,
    editingClientId?: string,
  ) => {
    setActionError(null)
    setFeedbackMessage(null)
    if (editingClientId) {
      const updated = await updateClientMutation.mutateAsync({
        id: editingClientId,
        input: values,
      })
      setFeedbackMessage(`Updated "${updated.companyName}".`)
      handleSelectClient(updated)
      return
    }

    const created = await createClientMutation.mutateAsync(values)
    setFeedbackMessage(`Added "${created.companyName}".`)
    handleSelectClient(created)
  }

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return
    const target = archiveTarget
    setArchiveTarget(null)
    setActionError(null)
    setFeedbackMessage(null)
    try {
      await archiveClientMutation.mutateAsync(target.id)
      setFeedbackMessage(`Archived "${target.companyName}".`)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to archive client.',
      )
    }
  }

  const filteredClients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return clients.filter((client) => {
      const archived = Boolean(client.isArchived)
      if (archiveScope === 'active_only' && archived) return false
      if (archiveScope === 'archived_only' && !archived) return false
      if (statusFilter !== 'All' && client.status !== statusFilter) return false
      if (!query) return true
      return (
        client.companyName.toLowerCase().includes(query) ||
        client.contactName.toLowerCase().includes(query) ||
        client.contactEmail.toLowerCase().includes(query) ||
        client.city.toLowerCase().includes(query)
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
            {client.city || 'No location'}
          </p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Primary Contact',
      cell: (client) => (
        <div className="min-w-44">
          <p className="text-foreground">{client.contactName || '—'}</p>
          <p className="text-xs text-muted-foreground">
            {client.contactEmail || '—'}
          </p>
        </div>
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
              disabled={restoreClientMutation.isPending}
              onClick={(event) => {
                event.stopPropagation()
                void handleRestoreClient(client)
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
              disabled={archiveClientMutation.isPending}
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

  const queryErrorMessage =
    clientsQuery.isError && clientsQuery.error instanceof Error
      ? clientsQuery.error.message
      : clientsQuery.isError
        ? 'Failed to load clients.'
        : null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="Manage client organizations, primary contacts, and archive visibility."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => void clientsQuery.refetch()}
              disabled={clientsQuery.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={
                  clientsQuery.isFetching ? 'size-4 animate-spin' : 'size-4'
                }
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

      {actionError || queryErrorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{actionError ?? queryErrorMessage}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void clientsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search by company, contact, email, or location..."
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

      {clientsQuery.isLoading ? (
        <LoadingState label="Loading clients..." rows={4} />
      ) : (
        <DataTable
          data={filteredClients}
          columns={columns}
          getRowKey={(client) => client.id}
          selectedKey={selectedClientId}
          onRowClick={handleSelectClient}
          caption="CRM client accounts"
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
                  ? 'Add a client record to start managing client accounts.'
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
            ? `Archiving ${archiveTarget.companyName} (${archiveTarget.contactName || 'No contact'}) moves it out of the active client list without permanently deleting it.`
            : 'Archive this client?'
        }
        confirmLabel="Confirm Archive"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => {
          void handleConfirmArchive()
        }}
      />
    </div>
  )
}
