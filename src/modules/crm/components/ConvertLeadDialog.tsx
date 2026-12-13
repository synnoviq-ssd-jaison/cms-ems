import { useState } from 'react'
import { AlertCircle, FolderGit2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/shared/FormField'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { LEAD_STAGE_LABELS } from '@/modules/crm/constants/crm.constants'
import { useConvertLeadMutation } from '@/modules/crm/hooks/useConvertLead'
import { convertLeadSchema } from '@/modules/crm/schemas/lead-conversion.schemas'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'
import type { LeadRecord } from '@/modules/crm/services/leads.service'

export interface ConvertLeadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  lead: LeadRecord | null
  onConverted?: (projectId: string, lead: LeadRecord) => void
}

function ConvertLeadFormBody({
  lead,
  onCancel,
  onConverted,
}: {
  lead: LeadRecord
  onCancel: () => void
  onConverted?: (projectId: string, lead: LeadRecord) => void
}) {
  const convertMutation = useConvertLeadMutation()
  const [projectName, setProjectName] = useState(lead.title)
  const [targetDate, setTargetDate] = useState(() =>
    getKolkataDateString(new Date()),
  )
  const [fieldErrors, setFieldErrors] = useState<{
    projectName?: string
    targetDate?: string
  }>({})
  const [conversionError, setConversionError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (convertMutation.isPending) return

    const parsed = convertLeadSchema.safeParse({
      lead: lead.id,
      project_name: projectName,
      target_date: targetDate,
    })

    if (!parsed.success) {
      const nextErrors: { projectName?: string; targetDate?: string } = {}
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'project_name') {
          nextErrors.projectName = issue.message
        }
        if (issue.path[0] === 'target_date') {
          nextErrors.targetDate = issue.message
        }
      }
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setConversionError(null)

    try {
      const result = await convertMutation.mutateAsync(parsed.data)
      onConverted?.(result.projectId, lead)
      onCancel()
    } catch (err) {
      setConversionError(
        err instanceof Error ? err.message : 'Unable to convert lead.',
      )
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={convertMutation.isPending}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs sm:grid-cols-2">
        <div>
          <p className="text-muted-foreground">Lead ID</p>
          <p className="mt-0.5 truncate font-mono font-medium text-foreground">
            {lead.id}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Selected Lead</p>
          <p className="mt-0.5 font-medium text-foreground">
            {lead.title} ({lead.prospect_name})
          </p>
        </div>
      </div>

      <FormField
        id={`convert-project-name-${lead.id}`}
        label="Project Name"
        required
        error={fieldErrors.projectName}
      >
        <Input
          id={`convert-project-name-${lead.id}`}
          value={projectName}
          disabled={convertMutation.isPending}
          aria-invalid={fieldErrors.projectName ? 'true' : 'false'}
          onChange={(event) => {
            setProjectName(event.target.value)
            if (fieldErrors.projectName) {
              setFieldErrors((prev) => ({ ...prev, projectName: undefined }))
            }
          }}
        />
      </FormField>

      <FormField
        id={`convert-target-date-${lead.id}`}
        label="Target Date"
        required
        hint="Target completion date (Asia/Kolkata)."
        error={fieldErrors.targetDate}
      >
        <Input
          id={`convert-target-date-${lead.id}`}
          type="date"
          value={targetDate}
          disabled={convertMutation.isPending}
          aria-invalid={fieldErrors.targetDate ? 'true' : 'false'}
          onChange={(event) => {
            setTargetDate(event.target.value)
            if (fieldErrors.targetDate) {
              setFieldErrors((prev) => ({ ...prev, targetDate: undefined }))
            }
          }}
        />
      </FormField>

      {conversionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{conversionError}</span>
        </div>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={convertMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={convertMutation.isPending || lead.stage === 'lost'}
        >
          {convertMutation.isPending ? (
            <>
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              <span>Converting...</span>
            </>
          ) : (
            <>
              <FolderGit2 aria-hidden="true" className="size-4" />
              <span>Convert to Project</span>
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ConvertLeadDialog({
  open,
  onOpenChange,
  lead,
  onConverted,
}: ConvertLeadDialogProps) {
  if (!lead) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Convert Lead to Project</DialogTitle>
          <DialogDescription>
            Create a project from{' '}
            <span className="font-medium text-foreground">{lead.title}</span> via
            the <code className="font-mono">convert_lead</code> RPC.
          </DialogDescription>
        </DialogHeader>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
          <div>
            <p className="font-medium text-foreground">{lead.prospect_name}</p>
            <p className="text-muted-foreground">
              {lead.country || 'No country specified'}
            </p>
          </div>
          <StatusBadge label={LEAD_STAGE_LABELS[lead.stage]} />
        </div>

        {open ? (
          <ConvertLeadFormBody
            key={lead.id}
            lead={lead}
            onCancel={() => onOpenChange(false)}
            onConverted={onConverted}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
