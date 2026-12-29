import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getKolkataTodayString } from '@/modules/reports/utils/reports.utils'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Pencil,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { AttachmentUploader } from '@/components/shared/AttachmentUploader'
import { useAuth } from '@/modules/auth'
import {
  useArchiveMilestoneMutation,
  useCreateMilestoneMutation,
  useProjectMilestones,
  useUpdateMilestoneMutation,
  useUpdateMilestoneQaMutation,
} from '@/modules/projects/hooks/useMilestones'
import {
  useArchiveProjectMutation,
  useProject,
  useUpdateProjectMutation,
  useUpdateProjectStatusMutation,
} from '@/modules/projects/hooks/useProjects'
import {
  createMilestoneSchema,
  defectSeveritySchema,
  qaSignoffSchema,
  updateMilestoneSchema,
  updateProjectSchema,
  type DefectSeverity,
  type ProjectStatus,
} from '@/modules/projects/schemas/projects.schemas'
import type { MilestoneRecord } from '@/modules/projects/services/milestones.service'

const DEFECT_SEVERITY_OPTIONS: readonly DefectSeverity[] =
  defectSeveritySchema.options

function ErrorAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const projectQuery = useProject(id)
  const milestonesQuery = useProjectMilestones(id)
  const updateStatusMutation = useUpdateProjectStatusMutation()
  const updateProjectMutation = useUpdateProjectMutation()
  const archiveProjectMutation = useArchiveProjectMutation()
  const createMilestoneMutation = useCreateMilestoneMutation()
  const updateMilestoneMutation = useUpdateMilestoneMutation()
  const updateQaMutation = useUpdateMilestoneQaMutation()
  const archiveMilestoneMutation = useArchiveMilestoneMutation()

  const [newTitle, setNewTitle] = useState('')
  const [newPlannedDate, setNewPlannedDate] = useState('')
  const [statusError, setStatusError] = useState<string | null>(null)
  const [projectEditError, setProjectEditError] = useState<string | null>(null)
  const [milestoneError, setMilestoneError] = useState<string | null>(null)
  const [qaError, setQaError] = useState<string | null>(null)

  const [isEditingProject, setIsEditingProject] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftStartDate, setDraftStartDate] = useState('')
  const [draftTargetEnd, setDraftTargetEnd] = useState('')
  const [draftScopeSummary, setDraftScopeSummary] = useState('')
  const [draftDeliverables, setDraftDeliverables] = useState('')
  const [draftAgreementRef, setDraftAgreementRef] = useState('')
  const [draftDriveUrl, setDraftDriveUrl] = useState('')
  const [archiveProjectOpen, setArchiveProjectOpen] = useState(false)

  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null)
  const [draftMilestoneTitle, setDraftMilestoneTitle] = useState('')
  const [draftMilestonePlannedDate, setDraftMilestonePlannedDate] = useState('')
  const [draftMilestoneActualDate, setDraftMilestoneActualDate] = useState('')

  const [qaReviewMilestoneId, setQaReviewMilestoneId] = useState<string | null>(null)
  const [draftDefectSeverity, setDraftDefectSeverity] = useState<DefectSeverity>('none')
  const [draftEvidenceUrl, setDraftEvidenceUrl] = useState('')
  const [draftCompletedDeliverables, setDraftCompletedDeliverables] = useState('')
  const [draftHandoverUrl, setDraftHandoverUrl] = useState('')
  const [draftClientAccepted, setDraftClientAccepted] = useState(false)

  const [archiveMilestoneTarget, setArchiveMilestoneTarget] = useState<MilestoneRecord | null>(null)

  const canManage =
    user?.role === 'director' ||
    user?.role === 'system_manager' ||
    user?.role === 'dept_lead'

  if (projectQuery.isLoading) {
    return (
      <main className="mx-auto max-w-5xl p-6 text-sm text-muted-foreground">
        Loading project details...
      </main>
    )
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <main className="mx-auto max-w-5xl space-y-4 p-6">
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {projectQuery.error instanceof Error
            ? projectQuery.error.message
            : 'Project not found.'}
        </div>
        <Link to="/projects" className="inline-flex items-center gap-1 text-sm underline">
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Link>
      </main>
    )
  }

  const project = projectQuery.data
  const milestones = milestonesQuery.data ?? []
  const todayStr = getKolkataTodayString()

  const startEditingProject = () => {
    setProjectEditError(null)
    setDraftName(project.name)
    setDraftStartDate(project.start_date ?? '')
    setDraftTargetEnd(project.target_end ?? '')
    setDraftScopeSummary(project.scope_summary ?? '')
    setDraftDeliverables(project.deliverables ?? '')
    setDraftAgreementRef(project.agreement_reference ?? '')
    setDraftDriveUrl(project.drive_folder_url ?? '')
    setIsEditingProject(true)
  }

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    setProjectEditError(null)

    const parsed = updateProjectSchema.safeParse({
      name: draftName,
      start_date: draftStartDate.trim() || null,
      target_end: draftTargetEnd.trim() || null,
      scope_summary: draftScopeSummary.trim() || null,
      deliverables: draftDeliverables.trim() || null,
      agreement_reference: draftAgreementRef.trim() || null,
      drive_folder_url: draftDriveUrl.trim() || null,
      status: project.status as ProjectStatus,
    })

    if (!parsed.success) {
      setProjectEditError(
        parsed.error.issues[0]?.message ?? 'Invalid project details.',
      )
      return
    }

    try {
      await updateProjectMutation.mutateAsync({
        id: project.id,
        input: {
          name: parsed.data.name,
          start_date: parsed.data.start_date ?? null,
          target_end: parsed.data.target_end ?? null,
          scope_summary: parsed.data.scope_summary ?? null,
          deliverables: parsed.data.deliverables ?? null,
          agreement_reference: parsed.data.agreement_reference ?? null,
          drive_folder_url: parsed.data.drive_folder_url ?? null,
        },
      })
      setIsEditingProject(false)
    } catch (err) {
      setProjectEditError(
        err instanceof Error ? err.message : 'Failed to update project details.',
      )
    }
  }

  const handleConfirmArchiveProject = async () => {
    setStatusError(null)
    try {
      await archiveProjectMutation.mutateAsync(project.id)
      navigate('/projects')
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Failed to archive project.',
      )
    }
  }

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault()
    setMilestoneError(null)
    if (!id) return

    const parsed = createMilestoneSchema.safeParse({
      project_id: id,
      title: newTitle,
      planned_date: newPlannedDate,
    })
    if (!parsed.success) {
      setMilestoneError(
        parsed.error.issues[0]?.message ??
          'Milestone title and valid planned date are required.',
      )
      return
    }

    try {
      await createMilestoneMutation.mutateAsync(parsed.data)
      setNewTitle('')
      setNewPlannedDate('')
    } catch (err) {
      setMilestoneError(err instanceof Error ? err.message : 'Failed to create milestone.')
    }
  }

  const startEditingMilestone = (milestone: MilestoneRecord) => {
    setMilestoneError(null)
    setQaReviewMilestoneId(null)
    setEditingMilestoneId(milestone.id)
    setDraftMilestoneTitle(milestone.title)
    setDraftMilestonePlannedDate(milestone.planned_date)
    setDraftMilestoneActualDate(milestone.actual_date ?? '')
  }

  const handleSaveMilestoneEdit = async (e: React.FormEvent, milestoneId: string) => {
    e.preventDefault()
    setMilestoneError(null)

    const parsed = updateMilestoneSchema.safeParse({
      title: draftMilestoneTitle,
      planned_date: draftMilestonePlannedDate,
      actual_date: draftMilestoneActualDate.trim() || null,
    })

    if (!parsed.success) {
      setMilestoneError(
        parsed.error.issues[0]?.message ?? 'Invalid milestone details.',
      )
      return
    }

    try {
      await updateMilestoneMutation.mutateAsync({
        id: milestoneId,
        projectId: project.id,
        input: {
          title: parsed.data.title,
          planned_date: parsed.data.planned_date,
          actual_date: parsed.data.actual_date ?? null,
        },
      })
      setEditingMilestoneId(null)
    } catch (err) {
      setMilestoneError(
        err instanceof Error ? err.message : 'Failed to update milestone.',
      )
    }
  }

  const handleConfirmArchiveMilestone = async () => {
    if (!archiveMilestoneTarget) return
    const target = archiveMilestoneTarget
    setArchiveMilestoneTarget(null)
    setMilestoneError(null)
    try {
      await archiveMilestoneMutation.mutateAsync({
        id: target.id,
        projectId: project.id,
      })
    } catch (err) {
      setMilestoneError(
        err instanceof Error ? err.message : 'Failed to archive milestone.',
      )
    }
  }

  const startQaReview = (milestone: MilestoneRecord) => {
    setQaError(null)
    setEditingMilestoneId(null)
    setQaReviewMilestoneId(milestone.id)
    setDraftDefectSeverity(
      DEFECT_SEVERITY_OPTIONS.includes(milestone.defect_severity as DefectSeverity)
        ? (milestone.defect_severity as DefectSeverity)
        : 'none',
    )
    setDraftEvidenceUrl(milestone.test_evidence_url ?? '')
    setDraftCompletedDeliverables(milestone.completed_deliverables ?? '')
    setDraftHandoverUrl(milestone.handover_url ?? '')
    setDraftClientAccepted(milestone.client_accepted)
  }

  const handleSaveQaReview = async (e: React.FormEvent, milestoneId: string) => {
    e.preventDefault()
    setQaError(null)

    const parsed = qaSignoffSchema.safeParse({
      defect_severity: draftDefectSeverity,
      test_evidence_url: draftEvidenceUrl.trim() || null,
      completed_deliverables: draftCompletedDeliverables.trim() || null,
      handover_url: draftHandoverUrl.trim() || null,
      client_accepted: draftClientAccepted,
    })

    if (!parsed.success) {
      setQaError(
        parsed.error.issues[0]?.message ?? 'Invalid QA sign-off details.',
      )
      return
    }

    try {
      await updateQaMutation.mutateAsync({
        id: milestoneId,
        projectId: project.id,
        input: {
          defect_severity: parsed.data.defect_severity,
          test_evidence_url: parsed.data.test_evidence_url ?? null,
          completed_deliverables: parsed.data.completed_deliverables ?? null,
          handover_url: parsed.data.handover_url ?? null,
          client_accepted: parsed.data.client_accepted,
        },
      })
      setQaReviewMilestoneId(null)
    } catch (err) {
      setQaError(
        err instanceof Error ? err.message : 'Failed to save QA sign-off.',
      )
    }
  }

  const handleStatusChange = async (nextStatus: ProjectStatus) => {
    setStatusError(null)
    try {
      await updateStatusMutation.mutateAsync({
        id: project.id,
        status: nextStatus,
      })
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Failed to update project status.',
      )
    }
  }

  const handleToggleMilestoneQa = async (milestone: MilestoneRecord) => {
    setQaError(null)
    const nextAccepted = !milestone.client_accepted
    try {
      await updateQaMutation.mutateAsync({
        id: milestone.id,
        projectId: project.id,
        input: {
          defect_severity: milestone.defect_severity as DefectSeverity,
          client_accepted: nextAccepted,
          ...(milestone.test_evidence_url
            ? { test_evidence_url: milestone.test_evidence_url }
            : {}),
          ...(milestone.completed_deliverables
            ? { completed_deliverables: milestone.completed_deliverables }
            : {}),
          ...(milestone.handover_url
            ? { handover_url: milestone.handover_url }
            : {}),
        },
      })
    } catch (err) {
      setQaError(
        err instanceof Error
          ? err.message
          : nextAccepted
            ? 'Failed to approve milestone QA.'
            : 'Failed to revoke milestone QA.',
      )
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
          <p className="font-mono text-xs text-muted-foreground">{project.project_code}</p>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Project status"
              value={project.status}
              disabled={updateStatusMutation.isPending}
              onChange={(e) =>
                void handleStatusChange(e.target.value as ProjectStatus)
              }
              className="h-9 rounded-md border border-input bg-background px-3 text-sm capitalize"
            >
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            {!isEditingProject ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startEditingProject}
              >
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                Edit Project
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={archiveProjectMutation.isPending}
              onClick={() => setArchiveProjectOpen(true)}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Archive className="mr-1.5 h-3.5 w-3.5" />
              Archive Project
            </Button>
          </div>
        ) : (
          <span className="rounded-full border px-3 py-1 text-xs font-medium capitalize">
            {project.status.replace('_', ' ')}
          </span>
        )}
      </div>

      {statusError ? <ErrorAlert message={statusError} /> : null}

      {isEditingProject ? (
        <form
          onSubmit={(e) => void handleSaveProjectEdit(e)}
          noValidate
          className="space-y-4 rounded-lg border bg-card p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Edit Project Details</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="project-name-input" className="mb-1 block text-xs font-medium text-muted-foreground">
                Project Name
              </label>
              <input
                id="project-name-input"
                type="text"
                value={draftName}
                disabled={updateProjectMutation.isPending}
                onChange={(e) => setDraftName(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="project-start-date-input" className="mb-1 block text-xs font-medium text-muted-foreground">
                Start Date
              </label>
              <input
                id="project-start-date-input"
                type="date"
                value={draftStartDate}
                disabled={updateProjectMutation.isPending}
                onChange={(e) => setDraftStartDate(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="project-target-end-input" className="mb-1 block text-xs font-medium text-muted-foreground">
                Target End
              </label>
              <input
                id="project-target-end-input"
                type="date"
                value={draftTargetEnd}
                disabled={updateProjectMutation.isPending}
                onChange={(e) => setDraftTargetEnd(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="project-agreement-ref-input" className="mb-1 block text-xs font-medium text-muted-foreground">
                Agreement Reference
              </label>
              <input
                id="project-agreement-ref-input"
                type="text"
                value={draftAgreementRef}
                disabled={updateProjectMutation.isPending}
                onChange={(e) => setDraftAgreementRef(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="project-drive-url-input" className="mb-1 block text-xs font-medium text-muted-foreground">
                Drive Folder URL
              </label>
              <input
                id="project-drive-url-input"
                type="url"
                value={draftDriveUrl}
                disabled={updateProjectMutation.isPending}
                onChange={(e) => setDraftDriveUrl(e.target.value)}
                placeholder="https://..."
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="project-scope-input" className="mb-1 block text-xs font-medium text-muted-foreground">
                Scope Summary
              </label>
              <textarea
                id="project-scope-input"
                rows={2}
                value={draftScopeSummary}
                disabled={updateProjectMutation.isPending}
                onChange={(e) => setDraftScopeSummary(e.target.value)}
                className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="project-deliverables-input" className="mb-1 block text-xs font-medium text-muted-foreground">
                Deliverables
              </label>
              <textarea
                id="project-deliverables-input"
                rows={2}
                value={draftDeliverables}
                disabled={updateProjectMutation.isPending}
                onChange={(e) => setDraftDeliverables(e.target.value)}
                className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <AttachmentUploader
              entityType="project"
              entityId={project.id}
              title="Project Documents, Agreements & Links"
              compact
            />
          </div>

          {projectEditError ? <ErrorAlert message={projectEditError} /> : null}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={updateProjectMutation.isPending}
              onClick={() => {
                setProjectEditError(null)
                setIsEditingProject(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={updateProjectMutation.isPending}>
              {updateProjectMutation.isPending ? 'Saving...' : 'Save Project'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Start Date</p>
            <p className="text-sm font-medium">{project.start_date ?? 'Not set'}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Target End</p>
            <p className="text-sm font-medium">{project.target_end ?? 'Not set'}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Agreement Reference</p>
            <p className="text-sm font-medium">{project.agreement_reference ?? 'Not set'}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Drive Folder</p>
            {project.drive_folder_url ? (
              <a
                href={project.drive_folder_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                <span className="truncate">{project.drive_folder_url}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            ) : (
              <p className="text-sm font-medium">Not set</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground">Scope Summary</p>
            <p className="mt-1 text-sm">{project.scope_summary ?? 'No scope summary recorded.'}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground">Deliverables</p>
            <p className="mt-1 text-sm">{project.deliverables ?? 'No deliverables recorded.'}</p>
          </div>
          <div className="sm:col-span-2">
            <AttachmentUploader
              entityType="project"
              entityId={project.id}
              title="Project Documents, Agreements & Links"
              readOnly
              compact
            />
          </div>
          {project.lead_id ? (
            <>
              <div className="sm:col-span-2">
                <AttachmentUploader
                  entityType="lead"
                  entityId={project.lead_id}
                  title="Lead Attachments (Inherited from Lead)"
                  readOnly
                  compact
                  hideWhenEmpty
                />
              </div>
              <div className="sm:col-span-2">
                <AttachmentUploader
                  entityType="proposal"
                  entityId={project.lead_id}
                  title="Proposal Documents (Inherited from Lead)"
                  readOnly
                  compact
                  hideWhenEmpty
                />
              </div>
            </>
          ) : null}
        </div>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Milestones &amp; QA</h2>

        {canManage ? (
          <form onSubmit={handleAddMilestone} noValidate className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              aria-label="New milestone title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New milestone title..."
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="date"
              aria-label="New milestone planned date"
              value={newPlannedDate}
              onChange={(e) => setNewPlannedDate(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <Button type="submit" disabled={createMilestoneMutation.isPending}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Milestone
            </Button>
          </form>
        ) : null}

        {milestoneError ? <ErrorAlert message={milestoneError} /> : null}
        {qaError ? <ErrorAlert message={qaError} /> : null}

        {milestonesQuery.isLoading ? (
          <div className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
            Loading milestones...
          </div>
        ) : milestonesQuery.isError ? (
          <ErrorAlert
            message={
              milestonesQuery.error instanceof Error
                ? milestonesQuery.error.message
                : 'Failed to load milestones.'
            }
          />
        ) : milestones.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No milestones recorded for this project.
          </div>
        ) : (
          <div className="divide-y rounded-lg border">
            {milestones.map((m) => {
              const isOverdue = !m.actual_date && m.planned_date < todayStr
              const isEditingThis = editingMilestoneId === m.id
              const isReviewingQa = qaReviewMilestoneId === m.id
              return (
                <div key={m.id} className="space-y-3 p-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <p className="font-medium">{m.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Planned: {m.planned_date} · Actual: {m.actual_date ?? 'Pending'} · Defect:{' '}
                        {m.defect_severity}
                        {isOverdue ? ' · Overdue' : ''}
                      </p>
                      {m.completed_deliverables || m.test_evidence_url || m.handover_url ? (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {m.completed_deliverables ? (
                            <span>Deliverables: {m.completed_deliverables}</span>
                          ) : null}
                          {m.test_evidence_url ? (
                            <a
                              href={m.test_evidence_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              Test Evidence
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                          {m.handover_url ? (
                            <a
                              href={m.handover_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              Handover
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          m.client_accepted
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-zinc-200 text-zinc-700'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {m.client_accepted ? 'QA Accepted' : 'Pending QA'}
                      </span>
                      {canManage ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={updateQaMutation.isPending}
                            onClick={() => void handleToggleMilestoneQa(m)}
                          >
                            {m.client_accepted ? 'Revoke QA' : 'Approve QA'}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => startQaReview(m)}
                            aria-label={`QA details for ${m.title}`}
                          >
                            <ClipboardCheck className="mr-1 h-3.5 w-3.5" />
                            QA Details
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => startEditingMilestone(m)}
                            aria-label={`Edit ${m.title}`}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={archiveMilestoneMutation.isPending}
                            onClick={() => setArchiveMilestoneTarget(m)}
                            aria-label={`Archive ${m.title}`}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Archive className="mr-1 h-3.5 w-3.5" />
                            Archive
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {isEditingThis ? (
                    <form
                      onSubmit={(e) => void handleSaveMilestoneEdit(e, m.id)}
                      noValidate
                      className="grid gap-3 rounded-md border bg-muted/20 p-3 sm:grid-cols-3"
                    >
                      <div>
                        <label htmlFor={`ms-title-${m.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                          Title
                        </label>
                        <input
                          id={`ms-title-${m.id}`}
                          type="text"
                          value={draftMilestoneTitle}
                          disabled={updateMilestoneMutation.isPending}
                          onChange={(e) => setDraftMilestoneTitle(e.target.value)}
                          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                        />
                      </div>
                      <div>
                        <label htmlFor={`ms-planned-${m.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                          Planned Date
                        </label>
                        <input
                          id={`ms-planned-${m.id}`}
                          type="date"
                          value={draftMilestonePlannedDate}
                          disabled={updateMilestoneMutation.isPending}
                          onChange={(e) => setDraftMilestonePlannedDate(e.target.value)}
                          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                        />
                      </div>
                      <div>
                        <label htmlFor={`ms-actual-${m.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                          Actual Date
                        </label>
                        <input
                          id={`ms-actual-${m.id}`}
                          type="date"
                          value={draftMilestoneActualDate}
                          disabled={updateMilestoneMutation.isPending}
                          onChange={(e) => setDraftMilestoneActualDate(e.target.value)}
                          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2 sm:col-span-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={updateMilestoneMutation.isPending}
                          onClick={() => setEditingMilestoneId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={updateMilestoneMutation.isPending}
                        >
                          {updateMilestoneMutation.isPending ? 'Saving...' : 'Save Milestone'}
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  {isReviewingQa ? (
                    <form
                      onSubmit={(e) => void handleSaveQaReview(e, m.id)}
                      noValidate
                      className="grid gap-3 rounded-md border bg-muted/20 p-3 sm:grid-cols-2"
                    >
                      <div>
                        <label htmlFor={`qa-severity-${m.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                          Defect Severity
                        </label>
                        <select
                          id={`qa-severity-${m.id}`}
                          value={draftDefectSeverity}
                          disabled={updateQaMutation.isPending}
                          onChange={(e) =>
                            setDraftDefectSeverity(e.target.value as DefectSeverity)
                          }
                          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs capitalize"
                        >
                          {DEFECT_SEVERITY_OPTIONS.map((severity) => (
                            <option key={severity} value={severity}>
                              {severity}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`qa-evidence-${m.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                          Test Evidence URL
                        </label>
                        <input
                          id={`qa-evidence-${m.id}`}
                          type="url"
                          value={draftEvidenceUrl}
                          disabled={updateQaMutation.isPending}
                          onChange={(e) => setDraftEvidenceUrl(e.target.value)}
                          placeholder="https://..."
                          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                        />
                      </div>
                      <div>
                        <label htmlFor={`qa-handover-${m.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                          Handover URL
                        </label>
                        <input
                          id={`qa-handover-${m.id}`}
                          type="url"
                          value={draftHandoverUrl}
                          disabled={updateQaMutation.isPending}
                          onChange={(e) => setDraftHandoverUrl(e.target.value)}
                          placeholder="https://..."
                          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-5">
                        <input
                          id={`qa-accepted-${m.id}`}
                          type="checkbox"
                          checked={draftClientAccepted}
                          disabled={updateQaMutation.isPending}
                          onChange={(e) => setDraftClientAccepted(e.target.checked)}
                        />
                        <label htmlFor={`qa-accepted-${m.id}`} className="text-xs font-medium">
                          Client Accepted
                        </label>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor={`qa-deliverables-${m.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                          Completed Deliverables
                        </label>
                        <textarea
                          id={`qa-deliverables-${m.id}`}
                          rows={2}
                          value={draftCompletedDeliverables}
                          disabled={updateQaMutation.isPending}
                          onChange={(e) => setDraftCompletedDeliverables(e.target.value)}
                          className="w-full rounded-md border border-input bg-background p-2 text-xs"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2 sm:col-span-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={updateQaMutation.isPending}
                          onClick={() => setQaReviewMilestoneId(null)}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={updateQaMutation.isPending}>
                          {updateQaMutation.isPending ? 'Saving...' : 'Save QA Sign-off'}
                        </Button>
                      </div>
                    </form>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {archiveProjectOpen ? (
        <ConfirmDialog
          open={archiveProjectOpen}
          onOpenChange={setArchiveProjectOpen}
          title={`Archive "${project.name}"?`}
          description="Archiving this project hides it from active project lists without permanently deleting it."
          confirmLabel="Confirm Archive"
          cancelLabel="Cancel"
          destructive
          onConfirm={() => {
            void handleConfirmArchiveProject()
          }}
        />
      ) : null}

      {archiveMilestoneTarget ? (
        <ConfirmDialog
          open={archiveMilestoneTarget !== null}
          onOpenChange={(open) => {
            if (!open) setArchiveMilestoneTarget(null)
          }}
          title={`Archive "${archiveMilestoneTarget.title}"?`}
          description="Archiving this milestone hides it from active project milestones without permanently deleting it."
          confirmLabel="Confirm Archive"
          cancelLabel="Cancel"
          destructive
          onConfirm={() => {
            void handleConfirmArchiveMilestone()
          }}
        />
      ) : null}
    </main>
  )
}
