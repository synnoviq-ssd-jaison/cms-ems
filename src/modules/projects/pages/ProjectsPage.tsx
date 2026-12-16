import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, RefreshCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useProjects } from '@/modules/projects/hooks/useProjects'
import type { ProjectStatus } from '@/modules/projects/schemas/projects.schemas'

export function ProjectsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | ProjectStatus>('all')

  const projectsQuery = useProjects({ search, status })
  const projects = projectsQuery.data ?? []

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
          disabled={projectsQuery.isFetching}
          onClick={() => void projectsQuery.refetch()}
        >
          <RefreshCw
            aria-hidden="true"
            className={projectsQuery.isFetching ? 'mr-1.5 h-3.5 w-3.5 animate-spin' : 'mr-1.5 h-3.5 w-3.5'}
          />
          Refresh
        </Button>
      </div>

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

      {projectsQuery.isLoading ? (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Loading projects...
        </div>
      ) : projectsQuery.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <span>
            {projectsQuery.error instanceof Error
              ? projectsQuery.error.message
              : 'Failed to load projects.'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void projectsQuery.refetch()}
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
                  <td className="px-4 py-3 font-mono text-xs">{project.project_code}</td>
                  <td className="px-4 py-3 font-medium">{project.name}</td>
                  <td className="px-4 py-3 capitalize">{project.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {project.start_date ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {project.target_end ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/projects/${project.id}`}>
                      <Button type="button" variant="outline" size="sm">
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        View Details
                      </Button>
                    </Link>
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
