import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Calendar,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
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
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import {
  LEAD_STAGE_OPTIONS,
  LEAD_STATUS_OPTIONS,
} from '@/modules/crm/services/crm.mock'
import { LeadFormDialog } from '@/modules/crm/components/LeadFormDialog'
import { LeadDetailsDrawerContent } from '@/modules/crm/components/LeadDetailsDrawerContent'
import type {
  Lead,
  LeadFormInput,
  LeadStage,
  LeadStatus,
} from '@/modules/crm/types/crm.types'

type StageFilterValue = 'All' | LeadStage
type StatusFilterValue = 'All' | LeadStatus

const STAGE_FILTER_OPTIONS: readonly FilterOption<StageFilterValue>[] = [
  { label: 'All stages', value: 'All' },
  ...LEAD_STAGE_OPTIONS.map((stage) => ({ label: stage, value: stage })),
]

const STATUS_FILTER_OPTIONS: readonly FilterOption<StatusFilterValue>[] = [
  { label: 'All statuses', value: 'All' },
  ...LEAD_STATUS_OPTIONS.map((status) => ({ label: status, value: status })),
]

export function LeadsPage() {
  const { leads, addLead, updateLead } = useCrmStore()
  const { openDrawer } = useLayoutContext()
  const [searchParams, setSearchParams] = useSearchParams()

  const searchQuery = searchParams.get('q') ?? ''
  const [stageFilter, setStageFilter] = useState<StageFilterValue>('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('All')
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)

  const [formDialogOpen, setFormDialogOpen] = useState(false)
  const [editingLead, setEditingLead] = useState<Lead | null>(null)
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

  const openEditLeadDialog = useCallback((lead: Lead) => {
    setEditingLead(lead)
    setFormDialogOpen(true)
  }, [])

  const inspectLead = useCallback(
    (lead: Lead) => {
      setSelectedLeadId(lead.id)
      openDrawer({
        title: lead.leadName,
        subtitle: `${lead.companyName} · Synthetic Lead`,
        content: (
          <LeadDetailsDrawerContent
            leadId={lead.id}
            onEditLead={openEditLeadDialog}
          />
        ),
      })
    },
    [openDrawer, openEditLeadDialog],
  )

  const filteredLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return leads.filter((lead) => {
      if (stageFilter !== 'All' && lead.stage !== stageFilter) return false
      if (statusFilter !== 'All' && lead.status !== statusFilter) return false
      if (!query) return true
      return (
        lead.leadName.toLowerCase().includes(query) ||
        lead.companyName.toLowerCase().includes(query) ||
        lead.email.toLowerCase().includes(query) ||
        lead.owner.toLowerCase().includes(query) ||
        lead.source.toLowerCase().includes(query)
      )
    })
  }, [leads, searchQuery, stageFilter, statusFilter])

  const handleOpenAdd = () => {
    setEditingLead(null)
    setFormDialogOpen(true)
  }

  const handleSaveLead = (values: LeadFormInput, editingLeadId?: string) => {
    if (editingLeadId) {
      const updated = updateLead(editingLeadId, values)
      if (updated) {
        setFeedbackMessage(
          `Updated "${updated.leadName}" (${updated.stage} · ${updated.status}) in local session state.`,
        )
        inspectLead(updated)
      }
      return
    }
    const created = addLead(values)
    setFeedbackMessage(
      `Added lead "${created.leadName}" to local mock pipeline. No external messages were sent.`,
    )
    inspectLead(created)
  }

  const resetFilters = () => {
    handleSearchChange('')
    setStageFilter('All')
    setStatusFilter('All')
  }

  const columns: readonly DataTableColumn<Lead>[] = [
    {
      key: 'lead',
      header: 'Lead & Company',
      cell: (lead) => (
        <div className="min-w-44">
          <p className="font-medium text-foreground">{lead.leadName}</p>
          <p className="text-xs text-muted-foreground">{lead.companyName}</p>
        </div>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      cell: (lead) => <StatusBadge label={lead.stage} />,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (lead) => <StatusBadge label={lead.status} />,
    },
    {
      key: 'followUp',
      header: 'Follow-up',
      cell: (lead) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground tabular-nums">
          <Calendar aria-hidden="true" className="size-3.5" />
          <span>{lead.followUpDate}</span>
        </span>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      cell: (lead) => (
        <span className="whitespace-nowrap text-foreground">{lead.owner}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (lead) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              openEditLeadDialog(lead)
            }}
            aria-label={`Edit ${lead.leadName}`}
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>Edit</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              inspectLead(lead)
            }}
          >
            Details
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads"
        description="Track lead progression, follow-up dates, and local communication history."
        badge={<Badge variant="outline">Mock CRM Pipeline</Badge>}
        actions={
          <Button type="button" onClick={handleOpenAdd}>
            <Plus aria-hidden="true" className="size-4" />
            <span>Add Lead</span>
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

      {/* Search and distinct Stage / Status filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search by lead name, company, email, owner, or source..."
            ariaLabel="Search leads"
            className="lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <StatusFilter
              id="leads-stage-filter"
              label="Stage"
              value={stageFilter}
              options={STAGE_FILTER_OPTIONS}
              onChange={setStageFilter}
            />
            <StatusFilter
              id="leads-status-filter"
              label="Status"
              value={statusFilter}
              options={STATUS_FILTER_OPTIONS}
              onChange={setStatusFilter}
            />
            <span className="text-xs text-muted-foreground tabular-nums">
              {filteredLeads.length} of {leads.length} shown
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Leads table */}
      <DataTable
        data={filteredLeads}
        columns={columns}
        getRowKey={(lead) => lead.id}
        selectedKey={selectedLeadId}
        onRowClick={inspectLead}
        caption="CRM leads list using synthetic sample data"
        emptyState={
          <EmptyState
            icon={<Target className="size-5" />}
            title="No matching leads"
            description="No synthetic leads match the current search, stage, or status filters."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
                <Button type="button" size="sm" onClick={handleOpenAdd}>
                  Add Lead
                </Button>
              </div>
            }
          />
        }
      />

      <LeadFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        editingLead={editingLead}
        onSave={handleSaveLead}
      />
    </div>
  )
}
