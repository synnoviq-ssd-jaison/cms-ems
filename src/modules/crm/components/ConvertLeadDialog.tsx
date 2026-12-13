import { useState } from 'react'
import { FolderGit2, Info } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
import type { Lead } from '@/modules/crm/types/crm.types'
import {
  getLocalTodayIsoDate,
  isValidIsoDate,
} from '@/modules/crm/utils/date.utils'

export interface ConvertLeadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  lead: Lead | null
}

function ConvertLeadFormBody({
  lead,
  onCancel,
}: {
  lead: Lead
  onCancel: () => void
}) {
  const [projectName, setProjectName] = useState(
    `${lead.companyName} — Project`,
  )
  const [targetDate, setTargetDate] = useState(() => getLocalTodayIsoDate())
  const [fieldErrors, setFieldErrors] = useState<{
    projectName?: string
    targetDate?: string
  }>({})

  const conversionDisabledReason =
    'Conversion is disabled until eligible lead stages are confirmed and useConvertLeadMutation / leads.service.ts are integrated.'

  const validateFields = (): boolean => {
    const errors: { projectName?: string; targetDate?: string } = {}
    if (projectName.trim().length < 3) {
      errors.projectName = 'Project name must be at least 3 characters.'
    }
    if (!isValidIsoDate(targetDate)) {
      errors.targetDate = 'Enter a valid target date (YYYY-MM-DD).'
    }
    setFieldErrors(errors)
    return !errors.projectName && !errors.targetDate
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    validateFields()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs sm:grid-cols-2">
        <div>
          <p className="text-muted-foreground">Lead ID (Derived)</p>
          <p className="mt-0.5 font-mono font-medium text-foreground">
            {lead.id}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Selected Lead</p>
          <p className="mt-0.5 font-medium text-foreground">
            {lead.leadName} ({lead.companyName})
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
          aria-invalid={fieldErrors.projectName ? 'true' : 'false'}
          onBlur={validateFields}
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
        error={fieldErrors.targetDate}
      >
        <Input
          id={`convert-target-date-${lead.id}`}
          type="date"
          value={targetDate}
          aria-invalid={fieldErrors.targetDate ? 'true' : 'false'}
          onBlur={validateFields}
          onChange={(event) => {
            setTargetDate(event.target.value)
            if (fieldErrors.targetDate) {
              setFieldErrors((prev) => ({ ...prev, targetDate: undefined }))
            }
          }}
        />
      </FormField>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled
          title={conversionDisabledReason}
          aria-disabled="true"
        >
          <FolderGit2 aria-hidden="true" className="size-4" />
          <span>Confirm Conversion (Disabled)</span>
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ConvertLeadDialog({
  open,
  onOpenChange,
  lead,
}: ConvertLeadDialogProps) {
  if (!lead) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>Convert Lead to Project</DialogTitle>
            <Badge variant="warning">Conversion Disabled</Badge>
          </div>
          <DialogDescription>
            Prepare project conversion details for{' '}
            <span className="font-medium text-foreground">{lead.leadName}</span>.
          </DialogDescription>
        </DialogHeader>

        <div
          role="note"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-medium">
              Awaiting Stage Eligibility &amp; Backend Hook
            </p>
            <p className="leading-relaxed">
              Conversion remains disabled until eligible lead stages are
              confirmed and <code className="font-mono">useConvertLeadMutation</code>{' '}
              is available in the repository. No project or client will be
              created manually.
            </p>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
          <div>
            <p className="font-medium text-foreground">{lead.companyName}</p>
            <p className="text-muted-foreground">Owner: {lead.owner}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusBadge label={lead.stage} />
            <StatusBadge label={lead.status} />
          </div>
        </div>

        {open ? (
          <ConvertLeadFormBody
            key={lead.id}
            lead={lead}
            onCancel={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
