import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, Eye, RefreshCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/modules/auth'
import { formatShortCode } from '@/lib/business-codes'
import {
  useArchiveProjectMutation,
  useArchivedProjects,
  useProjects,
  useRestoreProjectMutation,
} from '@/modules/projects/hooks/useProjects'
import type { ProjectStatus } from '@/modules/projects/schemas/projects.schemas'

export function ProjectsPage() {
  const { user } = useAuth()
  const canManageArchive =
    user?.role === 'director' ||
    user?.role === 'system_manager' ||
    user?.role === 'dept_lead'

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | ProjectStatus>('all')
  const [archiveFilter, setArchiveFilter] = useState<'active' | 'archived'>('active')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const projectsQuery = useProjects({ search, status })
  const archivedProjectsQuery = useArchivedProjects(
    canManageArchive && archiveFilter === 'archived',
  )
  const archiveMutation = useArchiveProjectMutation()
  const restoreMutation = useRestoreProjectMutation()

  const activeQuery = archiveFilter === 'archived' ? archivedProjectsQuery : projectsQuery

  const projects = useMemo(() => {
    const raw =
      archiveFilter === 'archived'
        ? (archivedProjectsQuery.data ?? [])
        : (projectsQuery.data ?? [])
    if (archiveFilter !== 'archived') return raw
    const q = search.trim().toLowerCase()
    return raw.filter((project) => {
      if (status !== 'all' && project.status !== status) return false
      if (!q) return true
      return (
        project.name.toLowerCase().includes(q) ||
        project.project_code.toLowerCase().includes(q) ||
        (project.short_code ?? '').toLowerCase().includes(q)
      )
    })
  }, [archiveFilter, archivedProjectsQuery.data, projectsQuery.data, search, status])

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Track delivery projects, timelines, and milestones.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={activeQuery.isFetching}
          onClick={() => void activeQuery.refetch()}
        >
          <RefreshCw
            aria-hidden="true"
            className={activeQuery.isFetching ? 'mr-1.5 h-3.5 w-3.5 animate-spin' : 'mr-1.5 h-3.5 w-3.5'}
          />
          Refresh
        </Button>
      </div>

      {feedback ? (
        <div
          role="status"
          className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
        >
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline">
            Dismiss
          </button>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="underline">
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name or code..."
            aria-label="Search projects"
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {canManageArchive ? (
          <select
            aria-label="Filter projects by archive status"
            value={archiveFilter}
            onChange={(e) => setArchiveFilter(e.target.value as 'active' | 'archived')}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="active">Active Projects</option>
            <option value="archived">Archived Projects</option>
          </select>
        ) : null}

        <select
          aria-label="Filter projects by status"
          value={status}
          onChange={(e) => setStatus(e.target.value as 'all' | ProjectStatus)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Statuses</option>
          <option value="planned">Planned</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {activeQuery.isLoading ? (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Loading projects...
        </div>
      ) : activeQuery.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <span>
            {activeQuery.error instanceof Error
              ? activeQuery.error.message
              : 'Failed to load projects.'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void activeQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No projects found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Project Name</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Start Date</th>
                <th className="px-4 py-3 font-medium">Target End</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {projects.map((project) => (
                <tr key={project.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono text-xs">
                    <div>{formatShortCode('PRJ', project.id, project.short_code)}</div>
                    <div className="text-[11px] text-muted-foreground">{project.project_code}</div>
                  </td>
                  <td className="px-4 py-3 font-medium">{project.name}</td>
                  <td className="px-4 py-3 capitalize">{project.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {project.start_date ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {project.deadline ?? project.end_date ?? project.target_end ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      {!project.deleted_at ? (
                        <Link to={`/projects/${project.id}`}>
                          <Button type="button" variant="outline" size="sm">
                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                            View Details
                          </Button>
                        </Link>
                      ) : null}
                      {canManageArchive ? (
                        project.deleted_at ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={restoreMutation.isPending}
                            onClick={async () => {
                              setActionError(null)
                              try {
                                await restoreMutation.mutateAsync(project.id)
                                setFeedback(`Restored project "${project.name}".`)
                              } catch (err) {
                                setActionError(
                                  err instanceof Error ? err.message : 'Failed to restore project.',
                                )
                              }
                            }}
                          >
                            <ArchiveRestore className="mr-1.5 h-3.5 w-3.5" />
                            Restore
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={archiveMutation.isPending}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={async () => {
                              setActionError(null)
                              try {
                                await archiveMutation.mutateAsync(project.id)
                                setFeedback(`Archived project "${project.name}".`)
                              } catch (err) {
                                setActionError(
                                  err instanceof Error ? err.message : 'Failed to archive project.',
                                )
                              }
                            }}
                          >
                            <Archive className="mr-1.5 h-3.5 w-3.5" />
                            Archive
                          </Button>
                        )
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
