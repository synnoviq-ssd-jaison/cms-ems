import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  ServerOff,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import { useFailedAuditEmailCount } from '@/modules/email-audit/hooks/useEmailAudit'
import { canAccessEmailAuditLogs } from '@/modules/email-audit/services/email-audit.service'
import { EmailAuditModuleError } from '@/modules/email-audit/types/email-audit.types'
import {
  FAILED_AUDIT_EMAILS_ROUTE,
  getEmailFailureDismissKey,
} from '@/modules/email-audit/utils/email-audit.utils'

function readDismissedFlag(key: string | null): boolean {
  if (!key || typeof window === 'undefined') {
    return false
  }
  try {
    return window.sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeDismissedFlag(key: string | null): void {
  if (!key || typeof window === 'undefined') {
    return
  }
  try {
    window.sessionStorage.setItem(key, '1')
  } catch {
    // Ignore storage quota/access errors; in-memory dismissal still hides the banner.
  }
}

export function EmailFailureBanner() {
  const { user, session, isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const authorized = isAuthenticated && canAccessEmailAuditLogs(user)
  const dismissKey = authorized
    ? getEmailFailureDismissKey(user?.id, session?.expiresAt)
    : null

  const [dismissedKeys, setDismissedKeys] = useState<Record<string, boolean>>({})

  const isDismissed =
    Boolean(dismissKey && dismissedKeys[dismissKey]) ||
    readDismissedFlag(dismissKey)

  const failedCountQuery = useFailedAuditEmailCount({
    enabled: !isAuthLoading && authorized && !isDismissed,
  })

  if (isAuthLoading || !authorized || isDismissed) {
    return null
  }

  if (failedCountQuery.isLoading) {
    return null
  }

  if (failedCountQuery.isError) {
    const isUnavailable =
      failedCountQuery.error instanceof EmailAuditModuleError &&
      failedCountQuery.error.code === 'BACKEND_UNAVAILABLE'

    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
      >
        <div className="flex items-center gap-2">
          {isUnavailable ? (
            <ServerOff aria-hidden="true" className="size-4 shrink-0" />
          ) : (
            <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          )}
          <span>
            {isUnavailable
              ? 'Email delivery failure count is currently unavailable.'
              : 'Unable to verify email delivery failure count right now.'}
          </span>
        </div>
        {!isUnavailable ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={failedCountQuery.isFetching}
            onClick={() => void failedCountQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Retry</span>
          </Button>
        ) : null}
      </div>
    )
  }

  const data = failedCountQuery.data
  const rawCount = data?.count

  // Validate strictly as a finite, non-negative integer; never round fractional values.
  if (
    !data ||
    typeof rawCount !== 'number' ||
    !Number.isFinite(rawCount) ||
    !Number.isInteger(rawCount) ||
    rawCount < 0
  ) {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          <span>Unable to verify email delivery failure count right now.</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={failedCountQuery.isFetching}
          onClick={() => void failedCountQuery.refetch()}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          <span>Retry</span>
        </Button>
      </div>
    )
  }

  if (rawCount === 0) {
    return null
  }

  const count = rawCount

  const title =
    count === 1 ? '1 failed audit email' : `${count} failed audit emails`

  const handleDismiss = () => {
    writeDismissedFlag(dismissKey)
    if (dismissKey) {
      setDismissedKeys((prev) => ({ ...prev, [dismissKey]: true }))
    }
  }

  return (
    <div
      role="alert"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3.5 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between dark:border-destructive/40 dark:bg-destructive/15"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-destructive/25 bg-background/80 text-destructive"
        >
          <AlertTriangle className="size-4" />
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold tabular-nums">{title}</p>
            <Badge variant="destructive" className="text-[10px]">
              Delivery Failure
            </Badge>
            {data.is_demo_data ? (
              <Badge variant="info" className="text-[10px]">
                Demo Mode
              </Badge>
            ) : null}
          </div>
          <p className="text-xs leading-relaxed text-destructive/90">
            Email delivery failures require your attention. Review the affected audit records.
            {data.is_demo_data
              ? ' (Demonstration data — live backend integration pending.)'
              : ''}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:pl-2">
        <Link
          to={FAILED_AUDIT_EMAILS_ROUTE}
          className="inline-flex h-7 items-center gap-1 rounded-[min(var(--radius-md),12px)] border border-destructive/30 bg-background px-2.5 text-[0.8rem] font-medium whitespace-nowrap text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span>View Failed Emails</span>
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleDismiss}
          aria-label="Dismiss email failure warning for this session"
          title="Dismiss for this session"
          className="text-destructive hover:bg-destructive/15 hover:text-destructive"
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </div>
  )
}
