import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Code2,
  Info,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useAuth } from '@/modules/auth'
import { canAccessEmailAuditLogs } from '@/modules/email-audit/services/email-audit.service'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
import type { EmailAuditRecord } from '@/modules/email-audit/types/email-audit.types'
import {
  formatEmailAuditTimestampIst,
  formatPayloadJson,
  getEmailAuditDirectionLabel,
  getEmailAuditModuleLabel,
  getEmailDeliveryStatusMeta,
} from '@/modules/email-audit/utils/email-audit.utils'

export interface EmailPayloadDrawerContentProps {
  record: EmailAuditRecord
  isDemoData: boolean
  /**
   * Verified viewer ID captured when the drawer was opened.
   * Guards against displaying stale audit data if the authenticated user
   * changes while the shared ContextDrawer retains previous content.
   */
  openedForViewerId: string | null
}

/**
 * Read-only Email Audit Details drawer content rendered inside `ContextDrawer`.
 *
 * SECURITY NOTES:
 * - Renders `payload_json` strictly as plain text inside `<pre>` using
 *   `formatPayloadJson`. Never uses `dangerouslySetInnerHTML`, `eval`, or
 *   console logging.
 * - Server-side scrubbing of secrets/PII inside `payload_json` remains a
 *   backend integration dependency.
 * - Provides zero edit, delete, resend, retry, copy, or export actions.
 */
export function EmailPayloadDrawerContent({
  record,
  isDemoData,
  openedForViewerId,
}: EmailPayloadDrawerContentProps) {
  const { user, isAuthenticated } = useAuth()
  const isAuthorizedViewer =
    isAuthenticated &&
    canAccessEmailAuditLogs(user) &&
    Boolean(openedForViewerId && user?.id === openedForViewerId)

  if (!isAuthorizedViewer) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive"
      >
        <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold">Access restricted</p>
          <p>
            Email audit details are available only to the active authenticated Director session that opened this record.
          </p>
        </div>
      </div>
    )
  }

  const statusMeta = getEmailDeliveryStatusMeta(record.delivery_status)
  const isIncoming = record.direction === 'incoming'
  const formattedJson = formatPayloadJson(record.payload_json)
  const recipients = Array.isArray(record.recipients) ? record.recipients : []

  return (
    <div className="space-y-5 text-xs">
      {/* Status & security badges */}
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
        <Badge variant="outline" className="gap-1">
          <ShieldCheck aria-hidden="true" className="size-3" />
          <span>Read-only</span>
        </Badge>
        {isDemoData ? <Badge variant="info">Demo Mode</Badge> : null}
      </div>

      {isDemoData ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200"
        >
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <p className="leading-relaxed">
            Fictional demonstration record — live email audit backend integration is pending.
          </p>
        </div>
      ) : null}

      {/* Section A: Record Information */}
      <section aria-labelledby="audit-drawer-record-info" className="space-y-2.5">
        <h3
          id="audit-drawer-record-info"
          className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
        >
          Record Information
        </h3>
        <dl className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Audit Record ID</dt>
            <dd
              className="font-mono font-medium break-all text-foreground"
              title={record.id || undefined}
            >
              {record.id ? formatId(record.id, ID_PREFIXES.AUDIT) : '—'}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Module</dt>
            <dd className="font-medium text-foreground">
              {getEmailAuditModuleLabel(record.module)}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Event Type</dt>
            <dd className="font-mono font-medium break-all text-foreground">
              {record.event_type || '—'}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Direction</dt>
            <dd>
              <Badge variant="outline" className="gap-1">
                {isIncoming ? (
                  <ArrowDownLeft aria-hidden="true" className="size-3" />
                ) : (
                  <ArrowUpRight aria-hidden="true" className="size-3" />
                )}
                <span>{getEmailAuditDirectionLabel(record.direction)}</span>
              </Badge>
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Created (IST)</dt>
            <dd className="font-medium text-foreground tabular-nums">
              {formatEmailAuditTimestampIst(record.created_at_ist)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Section B: Email Information */}
      <section aria-labelledby="audit-drawer-email-info" className="space-y-2.5">
        <h3
          id="audit-drawer-email-info"
          className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
        >
          <Mail aria-hidden="true" className="size-3.5" />
          <span>Email Information</span>
        </h3>
        <dl className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Subject</dt>
            <dd className="leading-relaxed font-medium break-words text-foreground">
              {record.subject || '—'}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Actor Email</dt>
            <dd className="break-all text-foreground">
              {record.actor_email || '—'}
            </dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">
              Recipients ({recipients.length})
            </dt>
            <dd>
              {recipients.length === 0 ? (
                <span className="text-muted-foreground">No recipients recorded.</span>
              ) : (
                <ul className="space-y-1">
                  {recipients.map((recipient, index) => (
                    <li
                      key={`${recipient}-${index}`}
                      className="rounded-md border border-border/60 bg-muted/30 px-2 py-1 break-all text-foreground"
                    >
                      {recipient}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* Section C: Delivery Information */}
      <section aria-labelledby="audit-drawer-delivery-info" className="space-y-2.5">
        <h3
          id="audit-drawer-delivery-info"
          className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
        >
          Delivery Information
        </h3>
        <dl className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">Delivery Status</dt>
            <dd>
              <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Retry Count</dt>
            <dd className="font-medium text-foreground tabular-nums">
              {Number.isFinite(record.retry_count) ? record.retry_count : '—'}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Provider Message ID</dt>
            <dd className="font-mono break-all text-foreground">
              {record.provider_msg_id ? (
                record.provider_msg_id
              ) : (
                <span className="font-sans text-muted-foreground">Not assigned</span>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
            <dt className="text-muted-foreground">Last Error</dt>
            <dd>
              {record.last_error ? (
                <div
                  role="note"
                  className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/10 p-2.5 text-destructive"
                >
                  <AlertTriangle
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0"
                  />
                  <p className="leading-relaxed break-words whitespace-pre-wrap">
                    {record.last_error}
                  </p>
                </div>
              ) : (
                <span className="text-muted-foreground">No error recorded.</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* Section D: Original JSON Payload */}
      <section aria-labelledby="audit-drawer-json-payload" className="space-y-2.5">
        <h3
          id="audit-drawer-json-payload"
          className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
        >
          <Code2 aria-hidden="true" className="size-3.5" />
          <span>Original JSON Payload</span>
        </h3>
        <div className="overflow-hidden rounded-lg border border-border bg-muted/40">
          <pre
            tabIndex={0}
            aria-label="Original JSON Payload"
            className="max-h-96 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {formattedJson}
          </pre>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Rendered as plain text. Sensitive-data scrubbing is enforced on the backend before audit records are returned.
        </p>
      </section>
    </div>
  )
}
