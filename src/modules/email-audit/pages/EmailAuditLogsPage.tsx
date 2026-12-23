import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Eye,
  Info,
  Mail,
  RefreshCw,
  ServerOff,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { PageHeader } from '@/components/shared/PageHeader'
import { SearchInput } from '@/components/shared/SearchInput'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { StatusFilter, type FilterOption } from '@/components/shared/StatusFilter'
import { useLayoutContext } from '@/components/layout/layout-context'
import { useAuth } from '@/modules/auth'
import {
  DEFAULT_EMAIL_AUDIT_FILTERS,
  EMAIL_AUDIT_MODULES,
  EMAIL_AUDIT_MODULE_FILTER_OPTIONS,
  EMAIL_AUDIT_STATUS_FILTER_OPTIONS,
  EmailAuditModuleError,
  EmailPayloadDrawerContent,
  canAccessEmailAuditLogs,
  formatEmailAuditTimestampIst,
  getEmailAuditDirectionLabel,
  getEmailAuditModuleLabel,
  getEmailDeliveryStatusMeta,
  isValidIstCalendarDate,
  resolveEmailAuditDateBounds,
  useEmailAuditLogs,
  type EmailAuditDatePreset,
  type EmailAuditDirectionFilter,
  type EmailAuditFilters,
  type EmailAuditModule,
  type EmailAuditModuleFilter,
  type EmailAuditRecord,
  type EmailAuditStatusFilter,
  type EmailDeliveryStatus,
} from '@/modules/email-audit'
import {
  EMAIL_AUDIT_DATE_PRESET_OPTIONS as DATE_PRESET_OPTS,
  EMAIL_AUDIT_DIRECTION_FILTER_OPTIONS as DIRECTION_FILTER_OPTS,
} from '@/modules/email-audit/utils/email-audit.utils'
import { cn } from '@/lib/utils'

const VALID_MODULE_SET = new Set<string>(EMAIL_AUDIT_MODULES)
const VALID_STATUS_SET = new Set<string>(['sent', 'failed', 'skipped', 'retrying'])
const VALID_DIRECTION_SET = new Set<string>(['incoming', 'outgoing'])
const VALID_RANGE_SET = new Set<string>([
  'all',
  'today_ist',
  'last_7_days_ist',
  'custom',
])

const DIRECTION_FILTER_OPTIONS_WITH_LABEL: readonly FilterOption<EmailAuditDirectionFilter>[] =
  DIRECTION_FILTER_OPTS.map((option) =>
    option.value === 'all'
      ? { label: 'All Directions', value: 'all' }
      : option,
  )

const DATE_PRESET_OPTIONS_WITH_LABEL: readonly FilterOption<EmailAuditDatePreset>[] =
  DATE_PRESET_OPTS.map((option) =>
    option.value === 'custom'
      ? { label: 'Custom Range', value: 'custom' }
      : option,
  )

function parseModuleParam(value: string | null): EmailAuditModuleFilter {
  if (!value) {
    return 'all'
  }
  const normalized = value.trim().toUpperCase()
  return VALID_MODULE_SET.has(normalized)
    ? (normalized as EmailAuditModule)
    : 'all'
}

function parseStatusParam(value: string | null): EmailAuditStatusFilter {
  if (!value) {
    return 'all'
  }
  const normalized = value.trim().toLowerCase()
  return VALID_STATUS_SET.has(normalized)
    ? (normalized as EmailDeliveryStatus)
    : 'all'
}

function parseDirectionParam(value: string | null): EmailAuditDirectionFilter {
  if (!value) {
    return 'all'
  }
  const normalized = value.trim().toLowerCase()
  return VALID_DIRECTION_SET.has(normalized)
    ? (normalized as EmailAuditDirectionFilter)
    : 'all'
}

function parseRangeParam(value: string | null): EmailAuditDatePreset {
  if (!value) {
    return 'all'
  }
  const normalized = value.trim().toLowerCase()
  return VALID_RANGE_SET.has(normalized)
    ? (normalized as EmailAuditDatePreset)
    : 'all'
}

function parseDateParam(value: string | null): string | undefined {
  if (!value) {
    return undefined
  }
  const trimmed = value.trim()
  return isValidIstCalendarDate(trimmed) ? trimmed : undefined
}

function renderRecipientsCell(recipients: readonly string[]) {
  if (!Array.isArray(recipients) || recipients.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>
  }

  const primary = recipients[0]
  const extraCount = recipients.length - 1
  const fullList = recipients.join(', ')

  return (
    <div className="max-w-52 min-w-36 space-y-0.5 text-xs" title={fullList}>
      <p className="truncate font-medium text-foreground">{primary}</p>
      {extraCount > 0 ? (
        <p className="text-[11px] text-muted-foreground tabular-nums">
          +{extraCount} more {extraCount === 1 ? 'recipient' : 'recipients'}
        </p>
      ) : null}
    </div>
  )
}

const EMAIL_AUDIT_DRAWER_OWNER = 'email-audit-details'

export function EmailAuditLogsPage() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { openDrawer, closeDrawer } = useLayoutContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const openedAuditDrawerRef = useRef(false)
  const previousViewerIdRef = useRef<string | null>(user?.id ?? null)

  // Keep free-text search in local state so sensitive subjects/recipients are
  // never placed into URL query parameters.
  const [searchQuery, setSearchQuery] = useState('')

  const moduleFilter = parseModuleParam(searchParams.get('module'))
  const statusFilter = parseStatusParam(searchParams.get('status'))
  const directionFilter = parseDirectionParam(searchParams.get('direction'))
  const datePreset = parseRangeParam(searchParams.get('range'))
  const urlStartDate =
    datePreset === 'custom' ? parseDateParam(searchParams.get('from')) : undefined
  const urlEndDate =
    datePreset === 'custom' ? parseDateParam(searchParams.get('to')) : undefined

  const [customStartDraft, setCustomStartDraft] = useState<{
    urlValue: string | undefined
    text: string
  } | null>(null)
  const [customEndDraft, setCustomEndDraft] = useState<{
    urlValue: string | undefined
    text: string
  } | null>(null)

  const customStartValue =
    customStartDraft && customStartDraft.urlValue === urlStartDate
      ? customStartDraft.text
      : (urlStartDate ?? '')
  const customEndValue =
    customEndDraft && customEndDraft.urlValue === urlEndDate
      ? customEndDraft.text
      : (urlEndDate ?? '')

  const startDate =
    datePreset === 'custom' ? (customStartValue || undefined) : undefined
  const endDate =
    datePreset === 'custom' ? (customEndValue || undefined) : undefined

  const customDateError = useMemo(() => {
    if (datePreset !== 'custom') {
      return null
    }
    if (!startDate || !endDate) {
      return 'Select both From Date and To Date for a custom IST range.'
    }
    return resolveEmailAuditDateBounds('custom', startDate, endDate).error
  }, [datePreset, startDate, endDate])

  const filters: EmailAuditFilters = useMemo(
    () => ({
      module: moduleFilter,
      deliveryStatus: statusFilter,
      direction: directionFilter,
      datePreset,
      startDate: datePreset === 'custom' ? startDate : undefined,
      endDate: datePreset === 'custom' ? endDate : undefined,
      search: searchQuery,
    }),
    [
      moduleFilter,
      statusFilter,
      directionFilter,
      datePreset,
      startDate,
      endDate,
      searchQuery,
    ],
  )

  const authorized = isAuthenticated && canAccessEmailAuditLogs(user)

  const auditQuery = useEmailAuditLogs(filters, {
    enabled: authorized && !customDateError,
  })
  const isDemoData = Boolean(auditQuery.data?.is_demo_data)

  // Close any open audit drawer if auth is lost or the authenticated viewer changes.
  useEffect(() => {
    const currentViewerId = user?.id ?? null
    const viewerChanged =
      previousViewerIdRef.current !== null &&
      previousViewerIdRef.current !== currentViewerId
    previousViewerIdRef.current = currentViewerId

    if (openedAuditDrawerRef.current && (!authorized || viewerChanged)) {
      closeDrawer(EMAIL_AUDIT_DRAWER_OWNER)
      setSelectedRecordId(null)
      openedAuditDrawerRef.current = false
    }
  }, [authorized, user?.id, closeDrawer])

  // Close audit drawer when navigating away from the Email Audit Logs page.
  useEffect(() => {
    return () => {
      if (openedAuditDrawerRef.current) {
        closeDrawer(EMAIL_AUDIT_DRAWER_OWNER)
        openedAuditDrawerRef.current = false
      }
    }
  }, [closeDrawer])

  const handleViewDetails = useCallback(
    (record: EmailAuditRecord) => {
      if (!isAuthenticated || !canAccessEmailAuditLogs(user) || !user?.id) {
        closeDrawer(EMAIL_AUDIT_DRAWER_OWNER)
        return
      }
      setSelectedRecordId(record.id)
      openedAuditDrawerRef.current = true
      openDrawer({
        owner: EMAIL_AUDIT_DRAWER_OWNER,
        title: 'Email Audit Details',
        subtitle: record.event_type
          ? `${record.event_type} · ${record.id}`
          : record.id,
        content: (
          <EmailPayloadDrawerContent
            record={record}
            isDemoData={isDemoData}
            openedForViewerId={user.id}
          />
        ),
      })
    },
    [isAuthenticated, user, isDemoData, openDrawer, closeDrawer],
  )

  const records = auditQuery.data?.records ?? []
  const totalCount = auditQuery.data?.total_count ?? records.length

  const updateUrlParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === 'all') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }
    setSearchParams(next)
  }

  const handleModuleChange = (value: EmailAuditModuleFilter) => {
    updateUrlParams({ module: value })
  }

  const handleStatusChange = (value: EmailAuditStatusFilter) => {
    updateUrlParams({ status: value })
  }

  const handleDirectionChange = (value: EmailAuditDirectionFilter) => {
    updateUrlParams({ direction: value })
  }

  const handleDatePresetChange = (value: EmailAuditDatePreset) => {
    if (value === 'custom') {
      updateUrlParams({
        range: 'custom',
        from:
          customStartValue && isValidIstCalendarDate(customStartValue)
            ? customStartValue
            : null,
        to:
          customEndValue && isValidIstCalendarDate(customEndValue)
            ? customEndValue
            : null,
      })
      return
    }
    setCustomStartDraft(null)
    setCustomEndDraft(null)
    updateUrlParams({ range: value, from: null, to: null })
  }

  const handleCustomStartChange = (value: string) => {
    const nextUrlFrom = isValidIstCalendarDate(value) ? value : undefined
    setCustomStartDraft({ urlValue: nextUrlFrom, text: value })
    updateUrlParams({
      range: 'custom',
      from: nextUrlFrom ?? null,
    })
  }

  const handleCustomEndChange = (value: string) => {
    const nextUrlTo = isValidIstCalendarDate(value) ? value : undefined
    setCustomEndDraft({ urlValue: nextUrlTo, text: value })
    updateUrlParams({
      range: 'custom',
      to: nextUrlTo ?? null,
    })
  }

  const hasActiveFilters =
    moduleFilter !== DEFAULT_EMAIL_AUDIT_FILTERS.module ||
    statusFilter !== DEFAULT_EMAIL_AUDIT_FILTERS.deliveryStatus ||
    directionFilter !== DEFAULT_EMAIL_AUDIT_FILTERS.direction ||
    datePreset !== DEFAULT_EMAIL_AUDIT_FILTERS.datePreset ||
    searchQuery.trim().length > 0

  const resetFilters = () => {
    setSearchQuery(DEFAULT_EMAIL_AUDIT_FILTERS.search)
    setCustomStartDraft(null)
    setCustomEndDraft(null)
    updateUrlParams({
      module: null,
      status: null,
      direction: null,
      range: null,
      from: null,
      to: null,
    })
  }

  const isBackendUnavailable =
    auditQuery.isError &&
    auditQuery.error instanceof EmailAuditModuleError &&
    auditQuery.error.code === 'BACKEND_UNAVAILABLE'

  const columns: readonly DataTableColumn<EmailAuditRecord>[] = [
    {
      key: 'created_at_ist',
      header: 'Date & Time (IST)',
      cell: (record) => (
        <span className="text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
          {formatEmailAuditTimestampIst(record.created_at_ist)}
        </span>
      ),
    },
    {
      key: 'direction',
      header: 'Direction',
      cell: (record) => {
        const isIncoming = record.direction === 'incoming'
        return (
          <Badge variant="outline" className="gap-1 whitespace-nowrap">
            {isIncoming ? (
              <ArrowDownLeft aria-hidden="true" className="size-3" />
            ) : (
              <ArrowUpRight aria-hidden="true" className="size-3" />
            )}
            <span>{getEmailAuditDirectionLabel(record.direction)}</span>
          </Badge>
        )
      },
    },
    {
      key: 'module_event',
      header: 'Module & Event Type',
      cell: (record) => (
        <div className="max-w-52 min-w-40 space-y-0.5">
          <p className="truncate text-xs font-medium text-foreground">
            {getEmailAuditModuleLabel(record.module)}
          </p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            {record.event_type || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      cell: (record) => (
        <div className="max-w-80 min-w-56">
          <p
            className="line-clamp-2 text-xs leading-relaxed break-words text-foreground"
            title={record.subject}
          >
            {record.subject || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'recipients',
      header: 'Recipients',
      cell: (record) => renderRecipientsCell(record.recipients),
    },
    {
      key: 'delivery_status',
      header: 'Delivery Status',
      cell: (record) => {
        const meta = getEmailDeliveryStatusMeta(record.delivery_status)
        return (
          <div className="space-y-0.5 whitespace-nowrap">
            <StatusBadge label={meta.label} variant={meta.variant} />
            {record.retry_count > 0 ? (
              <p className="text-[10px] text-muted-foreground tabular-nums">
                Retries: {record.retry_count}
              </p>
            ) : null}
          </div>
        )
      },
    },
    {
      key: 'action',
      header: 'Action',
      className: 'text-right',
      cell: (record) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={(event) => {
            event.stopPropagation()
            handleViewDetails(record)
          }}
          aria-label={`View details for email audit record ${record.id}`}
        >
          <Eye aria-hidden="true" className="size-3.5" />
          <span>View Details</span>
        </Button>
      ),
    },
  ]

  if (isAuthLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Email Audit Logs"
          description="Monitor system-generated email records, event details and delivery outcomes across all company modules."
        />
        <LoadingState label="Checking access..." rows={4} />
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Email Audit Logs"
          description="Monitor system-generated email records, event details and delivery outcomes across all company modules."
        />
        <EmptyState
          icon={<ShieldAlert className="size-5" />}
          title="Access restricted"
          description="Director access only. Audit records cannot be edited or deleted."
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Audit Logs"
        description="Monitor system-generated email records, event details and delivery outcomes across all company modules."
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="gap-1">
              <ShieldCheck aria-hidden="true" className="size-3" />
              <span>Read-only</span>
            </Badge>
            {auditQuery.data?.is_demo_data ? (
              <Badge variant="info">Demo Mode</Badge>
            ) : null}
          </div>
        }
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={auditQuery.isFetching || Boolean(customDateError)}
            onClick={() => void auditQuery.refetch()}
            aria-label="Refresh email audit logs"
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-3.5', auditQuery.isFetching && 'animate-spin')}
            />
            <span>{auditQuery.isFetching ? 'Refreshing...' : 'Refresh'}</span>
          </Button>
        }
      />

      <p className="text-xs text-muted-foreground">
        Director access only. Audit records cannot be edited or deleted.
      </p>

      {auditQuery.data?.is_demo_data ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              Demonstration data — Live email audit backend integration pending.
            </p>
            <p className="text-sky-800/90 dark:text-sky-200/80">
              Showing fictional records with reserved example.com addresses for local development review only. Retrying is a synthetic UI demonstration state.
            </p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search subject, recipient email, or event type..."
              ariaLabel="Search email audit logs"
              className="lg:max-w-sm"
            />

            <div className="flex flex-wrap items-center gap-3">
              <StatusFilter
                id="email-audit-module-filter"
                label="Module"
                value={moduleFilter}
                options={EMAIL_AUDIT_MODULE_FILTER_OPTIONS}
                onChange={handleModuleChange}
              />
              <StatusFilter
                id="email-audit-status-filter"
                label="Status"
                value={statusFilter}
                options={EMAIL_AUDIT_STATUS_FILTER_OPTIONS}
                onChange={handleStatusChange}
              />
              <StatusFilter
                id="email-audit-direction-filter"
                label="Direction"
                value={directionFilter}
                options={DIRECTION_FILTER_OPTIONS_WITH_LABEL}
                onChange={handleDirectionChange}
              />
              <StatusFilter
                id="email-audit-range-filter"
                label="Date Range"
                value={datePreset}
                options={DATE_PRESET_OPTIONS_WITH_LABEL}
                onChange={handleDatePresetChange}
              />
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                >
                  Reset filters
                </Button>
              ) : null}
            </div>
          </div>

          {datePreset === 'custom' ? (
            <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
              <div className="space-y-1">
                <label
                  htmlFor="email-audit-from-date"
                  className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                >
                  <Calendar aria-hidden="true" className="size-3.5" />
                  <span>From Date (IST)</span>
                </label>
                <Input
                  id="email-audit-from-date"
                  type="date"
                  value={customStartValue}
                  onChange={(event) => handleCustomStartChange(event.target.value)}
                  aria-invalid={Boolean(customDateError)}
                  className="h-9 w-auto min-w-40 text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="email-audit-to-date"
                  className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                >
                  <Calendar aria-hidden="true" className="size-3.5" />
                  <span>To Date (IST)</span>
                </label>
                <Input
                  id="email-audit-to-date"
                  type="date"
                  value={customEndValue}
                  onChange={(event) => handleCustomEndChange(event.target.value)}
                  aria-invalid={Boolean(customDateError)}
                  className="h-9 w-auto min-w-40 text-xs tabular-nums"
                />
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {customDateError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          <span>{customDateError}</span>
        </div>
      ) : isBackendUnavailable ? (
        <EmptyState
          icon={<ServerOff className="size-5" />}
          title="Email audit logs unavailable"
          description={
            auditQuery.error instanceof Error
              ? auditQuery.error.message
              : 'Live email audit logs backend integration is pending. Demonstration data is disabled outside development.'
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={auditQuery.isFetching}
              onClick={() => void auditQuery.refetch()}
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              <span>Retry</span>
            </Button>
          }
        />
      ) : auditQuery.isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {auditQuery.error instanceof Error
                ? auditQuery.error.message
                : 'Unable to load email audit logs.'}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={auditQuery.isFetching}
            onClick={() => void auditQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      ) : auditQuery.isLoading ? (
        <LoadingState label="Loading email audit logs..." rows={6} />
      ) : (
        <section aria-label="Email audit records" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Mail aria-hidden="true" className="size-3.5" />
              <span className="tabular-nums">
                {hasActiveFilters
                  ? `${totalCount} matching ${totalCount === 1 ? 'record' : 'records'}`
                  : `${totalCount} ${totalCount === 1 ? 'record' : 'records'}`}
              </span>
              {auditQuery.isFetching && !auditQuery.isLoading ? (
                <span className="text-foreground/70">Updating...</span>
              ) : null}
            </div>
            <span>Sorted newest first (Asia/Kolkata)</span>
          </div>

          <DataTable
            data={records}
            columns={columns}
            getRowKey={(record) => record.id}
            selectedKey={selectedRecordId}
            caption="Read-only email audit logs"
            emptyState={
              <EmptyState
                icon={<Mail className="size-5" />}
                title={
                  hasActiveFilters
                    ? 'No matching audit records'
                    : 'No email audit records found'
                }
                description={
                  hasActiveFilters
                    ? 'No audit records match your current module, status, direction, date range, or search filters.'
                    : 'No email audit log records were returned.'
                }
                action={
                  hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetFilters}
                    >
                      Reset filters
                    </Button>
                  ) : undefined
                }
              />
            }
          />
        </section>
      )}
    </div>
  )
}
