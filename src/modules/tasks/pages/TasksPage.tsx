import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Eye, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useProjects } from '@/modules/projects'
import { useCreateTaskMutation, useTasks } from '@/modules/tasks/hooks/useTasks'
import type { TaskPriority, TaskStatus } from '@/modules/tasks/schemas/tasks.schemas'
import { useAuth } from '@/modules/auth'

export function TasksPage() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [projectId, setProjectId] = useState('all')
  const [status, setStatus] = useState<'all' | TaskStatus>('all')
  const [priority, setPriority] = useState<'all' | TaskPriority>('all')

  const [createOpen, setCreateOpen] = useState(false)
  const [newProjectId, setNewProjectId] = useState('')
  const [newAssigneeId, setNewAssigneeId] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newDod, setNewDod] = useState('')
  const [newDueDate, setNewDueDate] = useState('')
  const [newEstHours, setNewEstHours] = useState(4)
  const [newPriority, setNewPriority] = useState<TaskPriority>('med')
  const [createError, setCreateError] = useState<string | null>(null)

  const projectsQuery = useProjects()
  const tasksQuery = useTasks({ search, projectId, status, priority })
  const createTaskMutation = useCreateTaskMutation()

  const tasks = tasksQuery.data ?? []
  const projects = projectsQuery.data ?? []
  const projectMap = new Map(projects.map((p) => [p.id, p.name]))
  const canManage =
    user?.role === 'director' ||
    user?.role === 'system_manager' ||
    user?.role === 'dept_lead'

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    try {
      await createTaskMutation.mutateAsync({
        project_id: newProjectId,
        assignee_id: newAssigneeId || (user?.id ?? ''),
        title: newTitle,
        dod_criteria: newDod,
        priority: newPriority,
        est_hours: newEstHours,
        due_date: newDueDate,
      })
      setCreateOpen(false)
      setNewTitle('')
      setNewDod('')
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create task.')
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Task Management</h1>
          <p className="text-sm text-muted-foreground">
            Allocate, track, and manage project tasks.
          </p>
        </div>

        {canManage ? (
          <Button type="button" onClick={() => setCreateOpen((prev) => !prev)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
        ) : null}
      </div>

      {createOpen && canManage ? (
        <form onSubmit={handleCreate} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
          <select
            required
            value={newProjectId}
            onChange={(e) => setNewProjectId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Select Project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Task title"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            required
            value={newDod}
            onChange={(e) => setNewDod(e.target.value)}
            placeholder="Definition of Done"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={newAssigneeId}
            onChange={(e) => setNewAssigneeId(e.target.value)}
            placeholder="Assignee UUID (defaults to you)"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="date"
            required
            value={newDueDate}
            onChange={(e) => setNewDueDate(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={newEstHours}
              onChange={(e) => setNewEstHours(Number(e.target.value))}
              className="h-9 w-24 rounded-md border border-input bg-background px-3 text-sm"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="low">Low</option>
              <option value="med">Med</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          {createError ? (
            <p className="text-xs text-destructive sm:col-span-3">{createError}</p>
          ) : null}
          <div className="flex justify-end gap-2 sm:col-span-3">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createTaskMutation.isPending}>
              {createTaskMutation.isPending ? 'Creating...' : 'Create Task'}
            </Button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none"
          />
        </div>

        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as 'all' | TaskStatus)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="blocked">Blocked</option>
          <option value="review">Review</option>
          <option value="done">Done</option>
        </select>

        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as 'all' | TaskPriority)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Priorities</option>
          <option value="low">Low</option>
          <option value="med">Med</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      {tasksQuery.isLoading ? (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Loading tasks...
        </div>
      ) : tasksQuery.isError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {tasksQuery.error instanceof Error ? tasksQuery.error.message : 'Failed to load tasks.'}
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No tasks match the current filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Task</th>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Due Date</th>
                <th className="px-4 py-3 font-medium">Est. Hrs</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tasks.map((task) => (
                <tr key={task.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 font-medium">
                      <span>{task.title}</span>
                      {task.is_blocker ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {projectMap.get(task.project_id) ?? task.project_id}
                  </td>
                  <td className="px-4 py-3 capitalize">{task.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3 capitalize">{task.priority}</td>
                  <td className="px-4 py-3">{task.due_date}</td>
                  <td className="px-4 py-3">{task.est_hours}h</td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/tasks/${task.id}`}>
                      <Button type="button" variant="outline" size="sm">
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        View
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
