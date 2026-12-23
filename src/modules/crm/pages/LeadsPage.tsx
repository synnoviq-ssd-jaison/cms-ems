import { useCallback, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  BarChart3,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Eye,
  FolderGit2,
  Pencil,
  Plus,
  RefreshCw,
  Target,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { PageHeader } from '@/components/shared/PageHeader'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { useLayoutContext } from '@/components/layout/layout-context'
import { useAuth } from '@/modules/auth'
import { formatShortCode } from '@/lib/business-codes'
import {
  LEAD_STAGE_LABELS,
  LEAD_STAGE_OPTIONS,
} from '@/modules/crm/constants/crm.constants'
import { useClients } from '@/modules/crm/hooks/useClients'
import {
  useArchiveLeadMutation,
  useArchivedLeads,
  useCreateLeadMutation,
  useLeads,
  useRestoreLeadMutation,
  useUpdateLeadMutation,
  useUpdateLeadStageMutation,
} from '@/modules/crm/hooks/useLeads'
import type {
  CreateLeadPayload,
  DbLeadStage,
  UpdateLeadPayload,
} from '@/modules/crm/schemas/leads.schemas'
import {
  categorizeFollowUp,
  getKolkataDateString,
  isLeadStalled,
} from '@/modules/crm/services/followups.service'
import { commitDraftAttachments, type DraftAttachment } from '@/lib/attachments'
import type { LeadRecord } from '@/modules/crm/services/leads.service'
import { LeadFormDialog } from '@/modules/crm/components/LeadFormDialog'
import { LeadDetailsDrawerContent } from '@/modules/crm/components/LeadDetailsDrawerContent'
import { ConvertLeadDialog } from '@/modules/crm/components/ConvertLeadDialog'
import { FollowUpManagementSection } from '@/modules/crm/components/FollowUpManagementSection'
import { CrmDashboardSection } from '@/modules/crm/components/CrmDashboardSection'
import { formatIsoDateDisplay } from '@/modules/crm/utils/date.utils'

type StageFilterValue = 'all' | DbLeadStage
type FollowUpStatusFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'stalled' | 'none'
type LeadsViewTab = 'pipeline' | 'follow-ups' | 'summary'

const STAGE_FILTER_OPTIONS: readonly FilterOption<StageFilterValue>[] = [
  { label: 'All stages', value: 'all' },
  ...LEAD_STAGE_OPTIONS.map((stage) => ({
    label: LEAD_STAGE_LABELS[stage],
    value: stage,
  })),
]

const FOLLOWUP_STATUS_OPTIONS: readonly FilterOption<FollowUpStatusFilter>[] = [
  { label: 'All follow-up states', value: 'all' },
  { label: 'Overdue', value: 'overdue' },
  { label: 'Due Today', value: 'today' },
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'Stalled (7+ days)', value: 'stalled' },
  { label: 'No follow-up set', value: 'none' },
]

export function LeadsPage() {
  const { openDrawer } = useLayoutContext()
  const { user } = useAuth()
  const canManageArchive =
    user?.role === 'director' ||
    user?.role === 'system_manager' ||
    user?.role === 'dept_lead'
  const [archiveFilter, setArchiveFilter] = useState<'active' | 'archived'>('active')
  const [searchParams, setSearchParams] = useSearchParams()

  const searchQuery = searchParams.get('q') ?? ''
  const [activeTab, setActiveTab] = useState<LeadsViewTab>('pipeline')
  const [stageFilter, setStageFilter] = useState<StageFilterValue>('all')
  const [followUpFilter, setFollowUpFilter] =
    useState<FollowUpStatusFilter>('all')
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null)

  const [formDialogOpen, setFormDialogOpen] = useState(false)
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null)
  const [convertingLead, setConvertingLead] = useState<LeadRecord | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<LeadRecord | null>(null)

  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [convertedProjectId, setConvertedProjectId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const leadsQuery = useLeads()
  const archivedLeadsQuery = useArchivedLeads(canManageArchive && archiveFilter === 'archived')
  const clientsQuery = useClients({ includeArchived: true })
  const createLeadMutation = useCreateLeadMutation()
  const updateLeadMutation = useUpdateLeadMutation()
  const updateStageMutation = useUpdateLeadStageMutation()
  const archiveLeadMutation = useArchiveLeadMutation()
  const restoreLeadMutation = useRestoreLeadMutation()

  const leads = useMemo(
    () =>
      archiveFilter === 'archived'
        ? (archivedLeadsQuery.data ?? [])
        : (leadsQuery.data ?? []),
    [archiveFilter, archivedLeadsQuery.data, leadsQuery.data],
  )

  const clientNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const client of clientsQuery.data ?? []) {
      map.set(client.id, client.companyName)
    }
    return map
  }, [clientsQuery.data])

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

  const openEditLeadDialog = useCallback((lead: LeadRecord) => {
    setActionError(null)
    setEditingLead(lead)
    setFormDialogOpen(true)
  }, [])

  const openConvertDialog = useCallback((lead: LeadRecord) => {
    setActionError(null)
    setConvertingLead(lead)
  }, [])

  const inspectLead = useCallback(
    (lead: LeadRecord) => {
      setSelectedLeadId(lead.id)
      openDrawer({
        title: lead.title,
        subtitle: `${lead.prospect_name} · ${LEAD_STAGE_LABELS[lead.stage]}`,
        content: (
          <LeadDetailsDrawerContent
            leadId={lead.id}
            onEditLead={openEditLeadDialog}
            onConvertLead={openConvertDialog}
            onArchiveLead={setArchiveTarget}
          />
        ),
      })
    },
    [openDrawer, openEditLeadDialog, openConvertDialog],
  )

  const filteredLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return leads.filter((lead) => {
      if (stageFilter !== 'all' && lead.stage !== stageFilter) return false

      if (followUpFilter !== 'all') {
        const isClosed = lead.stage === 'won' || lead.stage === 'lost'
        const bucket = categorizeFollowUp(lead.next_followup_at)
        const stalled = isLeadStalled(lead)
        if (followUpFilter === 'stalled') {
          if (!stalled) return false
        } else if (followUpFilter === 'none') {
          if (bucket !== 'none') return false
        } else {
          if (isClosed || bucket !== followUpFilter) return false
        }
      }

      if (!query) return true
      const linkedClientName = lead.client_id
        ? (clientNameById.get(lead.client_id) ?? '')
        : ''
      return (
        lead.title.toLowerCase().includes(query) ||
        lead.prospect_name.toLowerCase().includes(query) ||
        linkedClientName.toLowerCase().includes(query) ||
        (lead.source ?? '').toLowerCase().includes(query) ||
        (lead.country ?? '').toLowerCase().includes(query)
      )
    })
  }, [leads, searchQuery, stageFilter, followUpFilter, clientNameById])

  const handleOpenAdd = () => {
    setActionError(null)
    setEditingLead(null)
    setFormDialogOpen(true)
  }

  const handleSaveLead = async (
    payload: CreateLeadPayload | UpdateLeadPayload,
    editingLeadId?: string,
    draftAttachments?: DraftAttachment[],
  ) => {
    setActionError(null)
    setFeedbackMessage(null)
    setConvertedProjectId(null)
    if (editingLeadId) {
      const updated = await updateLeadMutation.mutateAsync({
        id: editingLeadId,
        input: payload,
      })
      setFeedbackMessage(
        `Updated "${updated.title}" (${LEAD_STAGE_LABELS[updated.stage]}).`,
      )
      inspectLead(updated)
      return
    }
    const created = await createLeadMutation.mutateAsync(
      payload as CreateLeadPayload,
    )
    if (draftAttachments?.length && user?.id) {
      await commitDraftAttachments({
        entityType: 'lead',
        entityId: created.id,
        drafts: draftAttachments,
        userId: user.id,
      })
    }
    setFeedbackMessage(`Created lead "${created.title || created.prospect_name || 'New Lead'}".`)
    inspectLead(created)
  }

  const handleStageQuickChange = async (
    lead: LeadRecord,
    nextStage: DbLeadStage,
  ) => {
    if (lead.stage === nextStage) return
    setActionError(null)
    setFeedbackMessage(null)
    setConvertedProjectId(null)
    try {
      const updated = await updateStageMutation.mutateAsync({
        id: lead.id,
        stage: nextStage,
      })
      setFeedbackMessage(
        `Updated "${updated.title}" stage to ${LEAD_STAGE_LABELS[updated.stage]}.`,
      )
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update lead stage.',
      )
    }
  }

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return
    const target = archiveTarget
    setArchiveTarget(null)
    setActionError(null)
    setFeedbackMessage(null)
    setConvertedProjectId(null)
    try {
      await archiveLeadMutation.mutateAsync(target.id)
      setFeedbackMessage(`Archived lead "${target.title}".`)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to archive lead.',
      )
    }
  }

  const hasActiveFilters =
    stageFilter !== 'all' ||
    followUpFilter !== 'all' ||
    searchQuery.trim().length > 0

  const resetFilters = () => {
    handleSearchChange('')
    setStageFilter('all')
    setFollowUpFilter('all')
  }

  const columns: readonly DataTableColumn<LeadRecord>[] = [
    {
      key: 'lead',
      header: 'Lead & Client',
      cell: (lead) => {
        const clientName = lead.client_id
          ? clientNameById.get(lead.client_id)
          : undefined
        return (
          <div className="min-w-44">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">
                {formatShortCode('LED', lead.id, lead.short_code)}
              </span>
              <p className="font-medium text-foreground">{lead.title}</p>
            </div>
            <p className="text-xs text-muted-foreground">
              {lead.prospect_name}
              {clientName ? ` · ${clientName}` : ''}
              {lead.source ? ` · ${lead.source}` : ''}
            </p>
          </div>
        )
      },
    },
    {
      key: 'stage',
      header: 'Stage',
      cell: (lead) => (
        <div
          onClick={(event) => event.stopPropagation()}
          className="min-w-32"
        >
          <Select
            aria-label={`Change stage for ${lead.title}`}
            value={lead.stage}
            disabled={updateStageMutation.isPending}
            onChange={(event) =>
              void handleStageQuickChange(lead, event.target.value as DbLeadStage)
            }
            className="h-8 text-xs"
          >
            {LEAD_STAGE_OPTIONS.map((stage) => (
              <option key={stage} value={stage}>
                {LEAD_STAGE_LABELS[stage]}
              </option>
            ))}
          </Select>
        </div>
      ),
    },
    {
      key: 'followUp',
      header: 'Follow-up',
      cell: (lead) => {
        const bucket = categorizeFollowUp(lead.next_followup_at)
        const stalled = isLeadStalled(lead)
        const isClosed = lead.stage === 'won' || lead.stage === 'lost'
        return (
          <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
              <Calendar aria-hidden="true" className="size-3.5" />
              <span>
                {lead.next_followup_at
                  ? formatIsoDateDisplay(
                      getKolkataDateString(lead.next_followup_at),
                    )
                  : 'Not scheduled'}
              </span>
            </span>
            {!isClosed && bucket === 'overdue' ? (
              <Badge variant="destructive">Overdue</Badge>
            ) : !isClosed && bucket === 'today' ? (
              <Badge variant="warning">Today</Badge>
            ) : stalled ? (
              <Badge variant="warning">Stalled</Badge>
            ) : null}
          </div>
        )
      },
    },
    {
      key: 'proposal',
      header: 'Proposal',
      cell: (lead) => (
        <span className="text-xs text-muted-foreground">
          {lead.proposal_url ? `v${lead.proposal_version}` : '—'}
        </span>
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
              inspectLead(lead)
            }}
            aria-label={`View details for ${lead.title}`}
          >
            <Eye aria-hidden="true" className="size-3.5" />
            <span>Details</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              openEditLeadDialog(lead)
            }}
            aria-label={`Edit ${lead.title}`}
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>Edit</span>
          </Button>
          {lead.stage !== 'lost' ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(event) => {
                event.stopPropagation()
                openConvertDialog(lead)
              }}
              aria-label={`Convert ${lead.title} to project`}
            >
              <FolderGit2 aria-hidden="true" className="size-3.5" />
              <span>Convert</span>
            </Button>
          ) : null}
          {lead.deleted_at ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={restoreLeadMutation.isPending}
              onClick={async (event) => {
                event.stopPropagation()
                setActionError(null)
                try {
                  await restoreLeadMutation.mutateAsync(lead.id)
                  setFeedbackMessage(`Restored lead "${lead.title}".`)
                } catch (err) {
                  setActionError(
                    err instanceof Error ? err.message : 'Failed to restore lead.',
                  )
                }
              }}
              aria-label={`Restore ${lead.title}`}
            >
              <ArchiveRestore aria-hidden="true" className="size-3.5" />
              <span>Restore</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={archiveLeadMutation.isPending}
              onClick={(event) => {
                event.stopPropagation()
                setArchiveTarget(lead)
              }}
              aria-label={`Archive ${lead.title}`}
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
    leadsQuery.isError && leadsQuery.error instanceof Error
      ? leadsQuery.error.message
      : leadsQuery.isError
        ? 'Failed to load leads.'
        : null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads & CRM Pipeline"
        description="Manage leads, follow-up schedules, proposals, communication logs, and project conversion."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => void leadsQuery.refetch()}
              disabled={leadsQuery.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={
                  leadsQuery.isFetching ? 'size-4 animate-spin' : 'size-4'
                }
              />
              <span>Refresh</span>
            </Button>
            <Button type="button" onClick={handleOpenAdd}>
              <Plus aria-hidden="true" className="size-4" />
              <span>Add Lead</span>
            </Button>
          </>
        }
      />

      <div
        role="tablist"
        aria-label="CRM Lead Views"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pipeline'}
          variant={activeTab === 'pipeline' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('pipeline')}
        >
          <Target aria-hidden="true" className="size-3.5" />
          <span>Leads Pipeline ({leads.length})</span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === 'follow-ups'}
          variant={activeTab === 'follow-ups' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('follow-ups')}
        >
          <CalendarClock aria-hidden="true" className="size-3.5" />
          <span>Follow-ups</span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === 'summary'}
          variant={activeTab === 'summary' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('summary')}
        >
          <BarChart3 aria-hidden="true" className="size-3.5" />
          <span>CRM Summary</span>
        </Button>
      </div>

      {feedbackMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <div className="flex flex-wrap items-center gap-2">
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            <span>{feedbackMessage}</span>
            {convertedProjectId ? (
              <Link
                to={`/projects/${convertedProjectId}`}
                className="font-semibold underline underline-offset-4"
              >
                Open Project
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              setFeedbackMessage(null)
              setConvertedProjectId(null)
            }}
            className="font-medium underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {queryErrorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{queryErrorMessage}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void leadsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="font-medium underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {activeTab === 'pipeline' ? (
        <>
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
              <SearchInput
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search by lead title, prospect, client, source, or country..."
                ariaLabel="Search leads"
                className="lg:max-w-sm"
              />
              <div className="flex flex-wrap items-center gap-3">
                {canManageArchive ? (
                  <StatusFilter
                    id="leads-archive-filter"
                    label="Records"
                    value={archiveFilter}
                    options={[
                      { label: 'Active', value: 'active' },
                      { label: 'Archived', value: 'archived' },
                    ]}
                    onChange={setArchiveFilter}
                  />
                ) : null}
                <StatusFilter
                  id="leads-stage-filter"
                  label="Stage"
                  value={stageFilter}
                  options={STAGE_FILTER_OPTIONS}
                  onChange={setStageFilter}
                />
                <StatusFilter
                  id="leads-followup-filter"
                  label="Follow-up"
                  value={followUpFilter}
                  options={FOLLOWUP_STATUS_OPTIONS}
                  onChange={setFollowUpFilter}
                />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {filteredLeads.length} of {leads.length} shown
                </span>
              </div>
            </CardContent>
          </Card>

          {leadsQuery.isLoading ? (
            <LoadingState label="Loading leads..." rows={4} />
          ) : leadsQuery.isError ? (
            <EmptyState
              icon={<AlertCircle className="size-5 text-destructive" />}
              title="Unable to load leads"
              description="Fix the connection or permission issue and retry loading CRM leads."
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void leadsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : (
            <DataTable
              data={filteredLeads}
              columns={columns}
              getRowKey={(lead) => lead.id}
              selectedKey={selectedLeadId}
              onRowClick={inspectLead}
              caption="CRM leads list"
              emptyState={
                <EmptyState
                  icon={<Target className="size-5" />}
                  title={
                    hasActiveFilters
                      ? 'No matching leads'
                      : 'No leads available'
                  }
                  description={
                    hasActiveFilters
                      ? 'No leads match the current search, stage, or follow-up filters.'
                      : 'Add a lead record to begin tracking your CRM pipeline.'
                  }
                  action={
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {hasActiveFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={resetFilters}
                        >
                          Reset filters
                        </Button>
                      ) : null}
                      <Button type="button" size="sm" onClick={handleOpenAdd}>
                        Add Lead
                      </Button>
                    </div>
                  }
                />
              }
            />
          )}
        </>
      ) : activeTab === 'follow-ups' ? (
        <FollowUpManagementSection onInspectLead={inspectLead} />
      ) : (
        <CrmDashboardSection />
      )}

      <LeadFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        editingLead={editingLead}
        onSave={handleSaveLead}
      />

      <ConvertLeadDialog
        open={convertingLead !== null}
        onOpenChange={(open) => {
          if (!open) setConvertingLead(null)
        }}
        lead={convertingLead}
        onConverted={(projectId, convertedLead) => {
          setActionError(null)
          setConvertedProjectId(projectId)
          setFeedbackMessage(
            `Converted "${convertedLead.title}" into project ${projectId}.`,
          )
        }}
      />

      <ConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null)
        }}
        title={
          archiveTarget
            ? `Archive "${archiveTarget.title}"?`
            : 'Archive lead?'
        }
        description={
          archiveTarget
            ? `Archiving "${archiveTarget.title}" (${archiveTarget.prospect_name}) hides it from active lead lists without permanently deleting the record.`
            : 'Archive this lead?'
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
