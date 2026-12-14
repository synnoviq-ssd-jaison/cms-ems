import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Building2,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  Plus,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/shared/PageHeader'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { EmptyState } from '@/components/shared/EmptyState'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import {
  useClients,
  useCreateClientMutation,
} from '@/modules/crm/hooks/useClients'
import { CLIENT_STATUS_OPTIONS } from '@/modules/crm/services/crm.mock'
import { AddClientDialog } from '@/modules/crm/components/AddClientDialog'
import type { Client, ClientStatus } from '@/modules/crm/types/crm.types'

type ClientStatusFilter = 'All' | ClientStatus

const STATUS_FILTER_OPTIONS: readonly FilterOption<ClientStatusFilter>[] = [
  { label: 'All statuses', value: 'All' },
  ...CLIENT_STATUS_OPTIONS.map((status) => ({ label: status, value: status })),
]

function ClientDrawerDetails({ client }: { client: Client }) {
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">Status</span>
        <StatusBadge label={client.status} />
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
          <p className="mt-1 font-medium text-foreground">
            {client.activeProjectsCount}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Added Date</p>
          <p className="mt-1 font-medium text-foreground">{client.createdAt}</p>
        </div>
      </div>

      <div className="space-y-1.5 rounded-lg border border-border p-3.5 text-xs">
        <p className="font-medium text-foreground">Notes (Synthetic)</p>
        <p className="leading-relaxed text-muted-foreground">
          {client.notes || 'No notes recorded for this sample client.'}
        </p>
      </div>
    </div>
  )
}

export function ClientsPage() {
  const { openDrawer } = useLayoutContext()
  const [searchParams, setSearchParams] = useSearchParams()

  const searchQuery = searchParams.get('q') ?? ''
  const [statusFilter, setStatusFilter] = useState<ClientStatusFilter>('All')
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null)
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  const clientsQuery = useClients({
    search: searchQuery,
    status: statusFilter,
  })
  const createClientMutation = useCreateClientMutation()
  const clients = clientsQuery.data ?? []
  const addClient = async (input: Parameters<typeof createClientMutation.mutateAsync>[0]) => {
    const created = await createClientMutation.mutateAsync(input)
    return created
  }

  const handleSearchChange = (value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) {
      next.set('q', value)
    } else {
      next.delete('q')
    }
    setSearchParams(next, { replace: true })
  }

  const filteredClients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return clients.filter((client) => {
      const matchesStatus =
        statusFilter === 'All' || client.status === statusFilter
      if (!matchesStatus) return false
      if (!query) return true
      return (
        client.companyName.toLowerCase().includes(query) ||
        client.contactName.toLowerCase().includes(query) ||
        client.contactEmail.toLowerCase().includes(query) ||
        client.industry.toLowerCase().includes(query) ||
        client.accountOwner.toLowerCase().includes(query)
      )
    })
  }, [clients, searchQuery, statusFilter])

  const handleSelectClient = (client: Client) => {
    setSelectedClientId(client.id)
    openDrawer({
      title: client.companyName,
      subtitle: `${client.industry || 'Client'} · ${client.status}`,
      content: <ClientDrawerDetails client={client} />,
    })
  }

  const resetFilters = () => {
    handleSearchChange('')
    setStatusFilter('All')
  }

  const columns: readonly DataTableColumn<Client>[] = [
    {
      key: 'company',
      header: 'Company',
      cell: (client) => (
        <div className="min-w-44">
          <p className="font-medium text-foreground">{client.companyName}</p>
          <p className="text-xs text-muted-foreground">{client.industry}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Primary Contact',
      cell: (client) => (
        <div className="min-w-40">
          <p className="text-foreground">{client.contactName}</p>
          <p className="text-xs text-muted-foreground">{client.contactEmail}</p>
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
      key: 'action',
      header: 'Details',
      className: 'text-right',
      cell: (client) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={(event) => {
            event.stopPropagation()
            handleSelectClient(client)
          }}
        >
          Inspect
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="Manage client organizations, primary contacts, and account statuses."
        badge={<Badge variant="outline">Mock CRM State</Badge>}
        actions={
          <Button type="button" onClick={() => setAddDialogOpen(true)}>
            <Plus aria-hidden="true" className="size-4" />
            <span>Add Client</span>
          </Button>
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

      {/* Filter toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search by company, contact, email, or owner..."
            ariaLabel="Search clients"
            className="sm:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <StatusFilter
              id="clients-status-filter"
              label="Status"
              value={statusFilter}
              options={STATUS_FILTER_OPTIONS}
              onChange={setStatusFilter}
            />
            <span className="text-xs text-muted-foreground tabular-nums">
              {filteredClients.length} of {clients.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Clients table */}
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
            title="No matching clients"
            description="No synthetic client accounts match the current search or status filter."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
                <Button type="button" size="sm" onClick={() => setAddDialogOpen(true)}>
                  Add Client
                </Button>
              </div>
            }
          />
        }
      />

      <AddClientDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onCreateClient={addClient}
        onClientCreated={(created) => {
          setFeedbackMessage(
            `Added "${created.companyName}" to local mock clients. No backend API was called.`,
          )
          handleSelectClient(created)
        }}
      />
    </div>
  )
}
