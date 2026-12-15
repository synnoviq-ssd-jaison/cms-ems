import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getKolkataTodayString } from '@/modules/reports/utils/reports.utils'
import { ArrowLeft, CheckCircle2, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import {
  useCreateMilestoneMutation,
  useProjectMilestones,
  useUpdateMilestoneQaMutation,
} from '@/modules/projects/hooks/useMilestones'
import {
  useProject,
  useUpdateProjectStatusMutation,
} from '@/modules/projects/hooks/useProjects'
import type { ProjectStatus } from '@/modules/projects/schemas/projects.schemas'

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const projectQuery = useProject(id)
  const milestonesQuery = useProjectMilestones(id)
  const updateStatusMutation = useUpdateProjectStatusMutation()
  const createMilestoneMutation = useCreateMilestoneMutation()
  const updateQaMutation = useUpdateMilestoneQaMutation()

  const [newTitle, setNewTitle] = useState('')
  const [newPlannedDate, setNewPlannedDate] = useState('')
  const [milestoneError, setMilestoneError] = useState<string | null>(null)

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
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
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

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault()
    setMilestoneError(null)
    if (!id || newTitle.trim().length < 2 || !newPlannedDate) {
      setMilestoneError('Milestone title and planned date are required.')
      return
    }
    try {
      await createMilestoneMutation.mutateAsync({
        project_id: id,
        title: newTitle.trim(),
        planned_date: newPlannedDate,
      })
      setNewTitle('')
      setNewPlannedDate('')
    } catch (err) {
      setMilestoneError(err instanceof Error ? err.message : 'Failed to create milestone.')
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex items-center justify-between gap-4">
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
          <select
            value={project.status}
            disabled={updateStatusMutation.isPending}
            onChange={(e) =>
              void updateStatusMutation.mutateAsync({
                id: project.id,
                status: e.target.value as ProjectStatus,
              })
            }
            className="h-9 rounded-md border border-input bg-background px-3 text-sm capitalize"
          >
            <option value="planned">Planned</option>
            <option value="active">Active</option>
            <option value="on_hold">On Hold</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        ) : (
          <span className="rounded-full border px-3 py-1 text-xs font-medium capitalize">
            {project.status.replace('_', ' ')}
          </span>
        )}
      </div>

      <div className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">Start Date</p>
          <p className="text-sm font-medium">{project.start_date ?? 'Not set'}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Target End</p>
          <p className="text-sm font-medium">{project.target_end ?? 'Not set'}</p>
        </div>
        <div className="sm:col-span-2">
          <p className="text-xs text-muted-foreground">Scope Summary</p>
          <p className="mt-1 text-sm">{project.scope_summary ?? 'No scope summary recorded.'}</p>
        </div>
        <div className="sm:col-span-2">
          <p className="text-xs text-muted-foreground">Deliverables</p>
          <p className="mt-1 text-sm">{project.deliverables ?? 'No deliverables recorded.'}</p>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Milestones &amp; QA</h2>

        {canManage ? (
          <form onSubmit={handleAddMilestone} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New milestone title..."
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="date"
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

        {milestoneError ? (
          <p className="text-xs text-destructive">{milestoneError}</p>
        ) : null}

        {milestonesQuery.isLoading ? (
          <div className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
            Loading milestones...
          </div>
        ) : milestones.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No milestones recorded for this project.
          </div>
        ) : (
          <div className="divide-y rounded-lg border">
            {milestones.map((m) => {
              const isOverdue = !m.actual_date && m.planned_date < todayStr
              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-medium">{m.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Planned: {m.planned_date} · Actual: {m.actual_date ?? 'Pending'} · Defect:{' '}
                      {m.defect_severity}
                      {isOverdue ? ' · Overdue' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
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
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={updateQaMutation.isPending}
                        onClick={() =>
                          void updateQaMutation.mutateAsync({
                            id: m.id,
                            projectId: project.id,
                            input: {
                              defect_severity: m.defect_severity as
                                | 'none'
                                | 'low'
                                | 'medium'
                                | 'high'
                                | 'critical',
                              client_accepted: !m.client_accepted,
                            },
                          })
                        }
                      >
                        {m.client_accepted ? 'Revoke QA' : 'Approve QA'}
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}
