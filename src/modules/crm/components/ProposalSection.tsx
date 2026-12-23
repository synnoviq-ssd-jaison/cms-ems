import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/shared/EmptyState'
import { FormField } from '@/components/shared/FormField'
import { AttachmentUploader } from '@/components/shared/AttachmentUploader'
import { useUpdateLeadMutation } from '@/modules/crm/hooks/useLeads'
import { updateProposalSchema } from '@/modules/crm/schemas/leads.schemas'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'
import type { LeadRecord } from '@/modules/crm/services/leads.service'
import { formatIsoDateDisplay } from '@/modules/crm/utils/date.utils'

export interface ProposalSectionProps {
  lead: LeadRecord
}

export function ProposalSection({ lead }: ProposalSectionProps) {
  const updateLeadMutation = useUpdateLeadMutation()

  const [isEditing, setIsEditing] = useState(false)
  const [url, setUrl] = useState(lead.proposal_url ?? '')
  const [version, setVersion] = useState(String(lead.proposal_version ?? 1))
  const [fieldErrors, setFieldErrors] = useState<{
    url?: string
    version?: string
  }>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  const openEditor = () => {
    setUrl(lead.proposal_url ?? '')
    setVersion(String(lead.proposal_version ?? 1))
    setFieldErrors({})
    setSaveError(null)
    setSaveSuccess(null)
    setIsEditing(true)
  }

  const handleCancel = () => {
    if (updateLeadMutation.isPending) return
    setIsEditing(false)
    setFieldErrors({})
    setSaveError(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (updateLeadMutation.isPending) return

    const trimmedUrl = url.trim()
    const parsedVersion = Number(version)
    const parsed = updateProposalSchema.safeParse({
      proposal_url: trimmedUrl ? trimmedUrl : null,
      proposal_version: Number.isInteger(parsedVersion) ? parsedVersion : 0,
    })

    if (!parsed.success) {
      const nextErrors: { url?: string; version?: string } = {}
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'proposal_url') {
          nextErrors.url = issue.message
        }
        if (issue.path[0] === 'proposal_version') {
          nextErrors.version = 'Version must be a whole number (1 or higher).'
        }
      }
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setSaveError(null)

    try {
      await updateLeadMutation.mutateAsync({
        id: lead.id,
        input: {
          proposal_url: parsed.data.proposal_url,
          proposal_version: parsed.data.proposal_version,
        },
      })
      setIsEditing(false)
      setSaveSuccess(`Updated proposal v${parsed.data.proposal_version}.`)
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Unable to update proposal details.',
      )
    }
  }

  return (
    <section aria-label="Proposal management" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Proposal Details
        </h3>
        {!isEditing ? (
          <Button type="button" variant="outline" size="sm" onClick={openEditor}>
            <Pencil aria-hidden="true" className="size-3.5" />
            <span>{lead.proposal_url ? 'Update Proposal' : 'Add Proposal'}</span>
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
          aria-busy={updateLeadMutation.isPending}
          className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5"
        >
          <FormField
            id={`proposal-url-${lead.id}`}
            label="Proposal URL"
            hint="Enter a valid https:// document URL or leave blank to clear."
            error={fieldErrors.url}
          >
            <Input
              id={`proposal-url-${lead.id}`}
              type="url"
              value={url}
              disabled={updateLeadMutation.isPending}
              placeholder="https://..."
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
              type="number"
              min={1}
              step={1}
              value={version}
              disabled={updateLeadMutation.isPending}
              aria-invalid={fieldErrors.version ? 'true' : 'false'}
              onChange={(event) => {
                setVersion(event.target.value)
                if (fieldErrors.version) {
                  setFieldErrors((prev) => ({ ...prev, version: undefined }))
                }
              }}
            />
          </FormField>

          <AttachmentUploader
            entityType="proposal"
            entityId={lead.id}
            title="Proposal Documents & Links"
            compact
          />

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
              disabled={updateLeadMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={updateLeadMutation.isPending}
            >
              {updateLeadMutation.isPending ? (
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
      ) : lead.proposal_url ? (
        <div className="space-y-2 rounded-lg border border-border bg-background p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <FileText aria-hidden="true" className="size-3.5 text-muted-foreground" />
              <span>Version {lead.proposal_version}</span>
            </span>
            <span className="text-[11px] text-muted-foreground">
              Updated {formatIsoDateDisplay(getKolkataDateString(lead.updated_at))}
            </span>
          </div>
          <a
            href={lead.proposal_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-1 truncate text-primary underline-offset-4 hover:underline"
          >
            <span className="truncate">{lead.proposal_url}</span>
            <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
          </a>
        </div>
      ) : (
        <EmptyState
          title="No proposal attached"
          description={`Current version: v${lead.proposal_version}. Add a proposal URL to link a document.`}
        />
      )}

      {!isEditing ? (
        <AttachmentUploader
          entityType="proposal"
          entityId={lead.id}
          title="Proposal Documents & Links"
          readOnly
          compact
        />
      ) : null}
    </section>
  )
}
