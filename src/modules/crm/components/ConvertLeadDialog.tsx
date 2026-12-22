import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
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
import { Select } from '@/components/ui/select'
import { FormField } from '@/components/shared/FormField'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { LEAD_STAGE_LABELS } from '@/modules/crm/constants/crm.constants'
import { useConvertLeadMutation } from '@/modules/crm/hooks/useConvertLead'
import {
  ALLOCATION_TYPES,
  convertLeadSchema,
  type AllocationType,
} from '@/modules/crm/schemas/lead-conversion.schemas'
import { listAllocationTeams } from '@/modules/crm/services/lead-conversion.service'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'
import type { LeadRecord } from '@/modules/crm/services/leads.service'
import { useDirectoryEmployees } from '@/modules/users'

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
  const [startDate, setStartDate] = useState('')
  const [allocationType, setAllocationType] = useState<AllocationType | ''>('')
  const [allocatedDepartment, setAllocatedDepartment] = useState('')
  const [allocatedTeamId, setAllocatedTeamId] = useState('')
  const [allocatedUserId, setAllocatedUserId] = useState('')
  const [leadOwnerId, setLeadOwnerId] = useState('')

  const employeesQuery = useDirectoryEmployees({ status: 'active' })
  const teamsQuery = useQuery({
    queryKey: ['allocation-teams'],
    queryFn: listAllocationTeams,
  })
  const activeEmployees = useMemo(
    () => (employeesQuery.data ?? []).filter((emp) => emp.is_active),
    [employeesQuery.data],
  )
  const departments = useMemo(
    () =>
      Array.from(
        new Set(
          activeEmployees
            .map((emp) => emp.department?.trim())
            .filter((dept): dept is string => Boolean(dept)),
        ),
      ).sort(),
    [activeEmployees],
  )

  const [fieldErrors, setFieldErrors] = useState<{
    projectName?: string
    targetDate?: string
    endDate?: string
    allocation?: string
  }>({})
  const [conversionError, setConversionError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (convertMutation.isPending) return

    const parsed = convertLeadSchema.safeParse({
      lead: lead.id,
      project_name: projectName,
      target_date: targetDate,
      ...(startDate ? { start_date: startDate } : {}),
      ...(allocationType ? { allocation_type: allocationType } : {}),
      ...(allocationType === 'department' && allocatedDepartment
        ? { allocated_department: allocatedDepartment }
        : {}),
      ...(allocationType === 'team' && allocatedTeamId
        ? { allocated_team_id: allocatedTeamId }
        : {}),
      ...(allocationType === 'employee' && allocatedUserId
        ? { allocated_user_id: allocatedUserId }
        : {}),
      ...(leadOwnerId ? { lead_owner_id: leadOwnerId } : {}),
    })

    if (!parsed.success) {
      const nextErrors: {
        projectName?: string
        targetDate?: string
        endDate?: string
        allocation?: string
      } = {}
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'project_name') {
          nextErrors.projectName = issue.message
        } else if (issue.path[0] === 'target_date') {
          nextErrors.targetDate = issue.message
        } else if (issue.path[0] === 'end_date') {
          nextErrors.endDate = issue.message
        } else if (
          issue.path[0] === 'allocated_department' ||
          issue.path[0] === 'allocated_team_id' ||
          issue.path[0] === 'allocated_user_id'
        ) {
          nextErrors.allocation = issue.message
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
          <p
            className="mt-0.5 truncate font-mono font-medium text-foreground"
            title={lead.id}
          >
            {formatId(lead.id, ID_PREFIXES.LEAD, lead.short_code)}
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

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={`convert-start-date-${lead.id}`} label="Start Date">
          <Input
            id={`convert-start-date-${lead.id}`}
            type="date"
            value={startDate}
            disabled={convertMutation.isPending}
            onChange={(event) => {
              const nextStart = event.target.value
              setStartDate(nextStart)
              if (nextStart && targetDate && targetDate < nextStart) {
                setTargetDate(nextStart)
              }
              if (fieldErrors.targetDate) {
                setFieldErrors((prev) => ({ ...prev, targetDate: undefined }))
              }
            }}
          />
        </FormField>

        <FormField
          id={`convert-target-date-${lead.id}`}
          label="Target Date (Deadline)"
          required
          hint="Target completion deadline (Asia/Kolkata)."
          error={fieldErrors.targetDate}
        >
          <Input
            id={`convert-target-date-${lead.id}`}
            type="date"
            value={targetDate}
            min={startDate || undefined}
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
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={`convert-allocation-type-${lead.id}`} label="Allocation Type">
          <Select
            id={`convert-allocation-type-${lead.id}`}
            value={allocationType}
            disabled={convertMutation.isPending}
            onChange={(event) => {
              const next = event.target.value as AllocationType | ''
              setAllocationType(next)
              setAllocatedDepartment('')
              setAllocatedTeamId('')
              setAllocatedUserId('')
              if (fieldErrors.allocation) {
                setFieldErrors((prev) => ({ ...prev, allocation: undefined }))
              }
            }}
          >
            <option value="">Default (Lead Owner)</option>
            {ALLOCATION_TYPES.map((type) => (
              <option key={type} value={type}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id={`convert-project-owner-${lead.id}`} label="Project Owner">
          <Select
            id={`convert-project-owner-${lead.id}`}
            value={leadOwnerId}
            disabled={convertMutation.isPending}
            onChange={(event) => setLeadOwnerId(event.target.value)}
          >
            <option value="">Keep lead owner</option>
            {activeEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name} ({emp.role})
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      {allocationType === 'department' ? (
        <FormField
          id={`convert-dept-${lead.id}`}
          label="Target Department"
          required
          error={fieldErrors.allocation}
        >
          <Select
            id={`convert-dept-${lead.id}`}
            value={allocatedDepartment}
            disabled={convertMutation.isPending}
            onChange={(event) => {
              setAllocatedDepartment(event.target.value)
              if (fieldErrors.allocation) {
                setFieldErrors((prev) => ({ ...prev, allocation: undefined }))
              }
            }}
          >
            <option value="">Select department...</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </Select>
        </FormField>
      ) : null}

      {allocationType === 'team' ? (
        <FormField
          id={`convert-team-${lead.id}`}
          label="Target Team"
          required
          error={fieldErrors.allocation}
        >
          <Select
            id={`convert-team-${lead.id}`}
            value={allocatedTeamId}
            disabled={convertMutation.isPending}
            onChange={(event) => {
              setAllocatedTeamId(event.target.value)
              if (fieldErrors.allocation) {
                setFieldErrors((prev) => ({ ...prev, allocation: undefined }))
              }
            }}
          >
            <option value="">Select team...</option>
            {(teamsQuery.data ?? []).map((team) => (
              <option key={team.id} value={team.id}>
                {team.name} ({team.department})
              </option>
            ))}
          </Select>
        </FormField>
      ) : null}

      {allocationType === 'employee' ? (
        <FormField
          id={`convert-employee-${lead.id}`}
          label="Target Employee"
          required
          error={fieldErrors.allocation}
        >
          <Select
            id={`convert-employee-${lead.id}`}
            value={allocatedUserId}
            disabled={convertMutation.isPending}
            onChange={(event) => {
              setAllocatedUserId(event.target.value)
              if (fieldErrors.allocation) {
                setFieldErrors((prev) => ({ ...prev, allocation: undefined }))
              }
            }}
          >
            <option value="">Select employee...</option>
            {activeEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name} ({emp.department || emp.role})
              </option>
            ))}
          </Select>
        </FormField>
      ) : null}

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
