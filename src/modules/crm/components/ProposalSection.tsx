import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/shared/EmptyState'
import { FormField } from '@/components/shared/FormField'
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import type { Lead } from '@/modules/crm/types/crm.types'
import { formatIsoDateDisplay } from '@/modules/crm/utils/date.utils'

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export interface ProposalSectionProps {
  lead: Lead
}

export function ProposalSection({ lead }: ProposalSectionProps) {
  const { updateLeadProposal } = useCrmStore()

  const [isEditing, setIsEditing] = useState(false)
  const [url, setUrl] = useState(lead.proposal?.url ?? '')
  const [version, setVersion] = useState(lead.proposal?.version ?? '')
  const [isSaving, setIsSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{
    url?: string
    version?: string
  }>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  const openEditor = () => {
    setUrl(lead.proposal?.url ?? '')
    setVersion(lead.proposal?.version ?? '')
    setFieldErrors({})
    setSaveError(null)
    setSaveSuccess(null)
    setIsEditing(true)
  }

  const handleCancel = () => {
    if (isSaving) return
    setIsEditing(false)
    setFieldErrors({})
    setSaveError(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSaving) return

    const errors: { url?: string; version?: string } = {}
    const trimmedUrl = url.trim()
    const trimmedVersion = version.trim()

    if (!trimmedUrl) {
      errors.url = 'Proposal URL is required.'
    } else if (!isValidHttpUrl(trimmedUrl)) {
      errors.url = 'Enter a valid http:// or https:// URL.'
    }

    if (!trimmedVersion) {
      errors.version = 'Proposal version is required (e.g. v1.0).'
    } else if (trimmedVersion.length > 40) {
      errors.version = 'Version must be 40 characters or fewer.'
    }

    if (errors.url || errors.version) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setSaveError(null)
    setIsSaving(true)

    try {
      await new Promise((resolve) => setTimeout(resolve, 250))
      const updated = updateLeadProposal(lead.id, {
        url: trimmedUrl,
        version: trimmedVersion,
      })
      if (!updated) {
        setSaveError('Lead record not found in local CRM state.')
        return
      }
      setIsEditing(false)
      setSaveSuccess(
        `Saved proposal ${trimmedVersion} in local demo state (backend schema pending).`,
      )
    } catch {
      setSaveError('Unable to update local proposal details.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section aria-label="Proposal management" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Proposal Details
          </h3>
          <Badge variant="outline">Local Scope</Badge>
        </div>
        {!isEditing ? (
          <Button type="button" variant="outline" size="sm" onClick={openEditor}>
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>{lead.proposal ? 'Update Proposal' : 'Add Proposal'}</span>
          </Button>
        ) : null}
      </div>

      {saveSuccess ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      ) : null}

      {isEditing ? (
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-busy={isSaving}
          className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5"
        >
          <FormField
            id={`proposal-url-${lead.id}`}
            label="Proposal URL"
            required
            error={fieldErrors.url}
          >
            <Input
              id={`proposal-url-${lead.id}`}
              type="url"
              value={url}
              disabled={isSaving}
              placeholder="https://proposals.example.test/..."
              aria-invalid={fieldErrors.url ? 'true' : 'false'}
              onChange={(event) => {
                setUrl(event.target.value)
                if (fieldErrors.url) {
                  setFieldErrors((prev) => ({ ...prev, url: undefined }))
                }
              }}
            />
          </FormField>

          <FormField
            id={`proposal-version-${lead.id}`}
            label="Proposal Version"
            required
            error={fieldErrors.version}
          >
            <Input
              id={`proposal-version-${lead.id}`}
              value={version}
              disabled={isSaving}
              placeholder="e.g. v1.2"
              aria-invalid={fieldErrors.version ? 'true' : 'false'}
              onChange={(event) => {
                setVersion(event.target.value)
                if (fieldErrors.version) {
                  setFieldErrors((prev) => ({ ...prev, version: undefined }))
                }
              }}
            />
          </FormField>

          {saveError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>{saveError}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancel}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Proposal</span>
              )}
            </Button>
          </div>
        </form>
      ) : lead.proposal ? (
        <div className="space-y-2 rounded-lg border border-border bg-background p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <FileText aria-hidden="true" className="size-3.5 text-muted-foreground" />
              <span>Version {lead.proposal.version}</span>
            </span>
            <span className="text-[11px] text-muted-foreground">
              Updated {formatIsoDateDisplay(lead.proposal.updatedAt)}
            </span>
          </div>
          <a
            href={lead.proposal.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-1 truncate text-primary underline-offset-4 hover:underline"
          >
            <span className="truncate">{lead.proposal.url}</span>
            <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
          </a>
        </div>
      ) : (
        <EmptyState
          title="No proposal attached"
          description="Add a proposal URL and version to track drafts in local demo state."
        />
      )}
    </section>
  )
}
