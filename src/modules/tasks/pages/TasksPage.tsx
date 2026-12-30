import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Archive, ArchiveRestore, Eye, Pencil, Plus, Search, UserCheck } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { AttachmentUploader } from '@/components/shared/AttachmentUploader'
import { commitDraftAttachments, type DraftAttachment } from '@/lib/attachments'
import { Button } from '@/components/ui/button'
import { formatShortCode } from '@/lib/business-codes'
import {
  formatUserAttribution,
  type AttributionUser,
} from '@/lib/user-attribution'
import { useAuth } from '@/modules/auth'
import { useProjects } from '@/modules/projects'
import {
  useArchiveTaskMutation,
  useArchivedTasks,
  useCreateTaskMutation,
  useReassignTaskMutation,
  useRestoreTaskMutation,
  useTasks,
  useUpdateTaskMutation,
} from '@/modules/tasks/hooks/useTasks'
import type { TaskPriority, TaskStatus } from '@/modules/tasks/schemas/tasks.schemas'
import type { TaskRecord } from '@/modules/tasks/services/tasks.service'
import {
  resolveTaskAssigneeName,
  validateCreateTaskInput,
  validateUpdateTaskInput,
} from '@/modules/tasks/utils/task-helpers'
import {
  useDirectoryEmployees,
  useUserAttributionDirectory,
} from '@/modules/users/hooks/useEmployeeDirectory'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

export function TasksPage() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [newTaskDrafts, setNewTaskDrafts] = useState<DraftAttachment[]>([])
  const [projectId, setProjectId] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [status, setStatus] = useState<'all' | TaskStatus>('all')
  const [priority, setPriority] = useState<'all' | TaskPriority>('all')
  const [archiveFilter, setArchiveFilter] = useState<'active' | 'archived'>('active')

  const [createOpen, setCreateOpen] = useState(false)
  const [newProjectId, setNewProjectId] = useState('')
  const [newAssigneeId, setNewAssigneeId] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newDod, setNewDod] = useState('')
  const [newStartAt, setNewStartAt] = useState('')
  const [newEndAt, setNewEndAt] = useState('')
  const [newEstHours, setNewEstHours] = useState(4)
  const [newPriority, setNewPriority] = useState<TaskPriority>('med')
  const [createError, setCreateError] = useState<string | null>(null)

  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDod, setEditDod] = useState('')
  const [editDueDate, setEditDueDate] = useState('')
  const [editStartAt, setEditStartAt] = useState('')
  const [editEndAt, setEditEndAt] = useState('')
  const [editEstHours, setEditEstHours] = useState(4)
  const [editPriority, setEditPriority] = useState<TaskPriority>('med')
  const [editStatus, setEditStatus] = useState<TaskStatus>('todo')
  const [editError, setEditError] = useState<string | null>(null)

  const [reassignTarget, setReassignTarget] = useState<TaskRecord | null>(null)
  const [nextAssigneeId, setNextAssigneeId] = useState('')
  const [reassignError, setReassignError] = useState<string | null>(null)

  const [archiveTarget, setArchiveTarget] = useState<TaskRecord | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const projectsQuery = useProjects()
  const directoryQuery = useDirectoryEmployees({})
  const attributionQuery = useUserAttributionDirectory()
  const tasksQuery = useTasks({
    search,
    projectId,
    assigneeId: assigneeFilter,
    status,
    priority,
  })
  const archivedTasksQuery = useArchivedTasks(archiveFilter === 'archived')
  const createTaskMutation = useCreateTaskMutation()
  const updateTaskMutation = useUpdateTaskMutation()
  const reassignTaskMutation = useReassignTaskMutation()
  const archiveTaskMutation = useArchiveTaskMutation()
  const restoreTaskMutation = useRestoreTaskMutation()

  const tasks = useMemo(() => {
    if (archiveFilter !== 'archived') {
      return tasksQuery.data ?? []
    }
    const q = search.trim().toLowerCase()
    return (archivedTasksQuery.data ?? []).filter((task) => {
      if (projectId !== 'all' && task.project_id !== projectId) return false
      if (assigneeFilter !== 'all' && task.assignee_id !== assigneeFilter) return false
      if (status !== 'all' && task.status !== status) return false
      if (priority !== 'all' && task.priority !== priority) return false
      if (!q) return true
      return (
        task.title.toLowerCase().includes(q) ||
        (task.short_code ?? '').toLowerCase().includes(q)
      )
    })
  }, [
    archiveFilter,
    archivedTasksQuery.data,
    assigneeFilter,
    priority,
    projectId,
    search,
    status,
    tasksQuery.data,
  ])
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects],
  )
  const employees = useMemo(() => directoryQuery.data ?? [], [directoryQuery.data])
  const employeesById = useMemo(() => {
    const map = new Map<string, EmployeeRecord>()
    for (const emp of employees) {
      map.set(emp.id, emp)
    }
    return map
  }, [employees])
  const attributionById = useMemo(() => {
    const map = new Map<string, AttributionUser>()
    for (const entry of attributionQuery.data ?? []) {
      map.set(entry.id, entry)
    }
    for (const emp of employees) {
      map.set(emp.id, emp)
    }
    return map
  }, [attributionQuery.data, employees])
  const activeEmployees = useMemo(
    () => employees.filter((emp) => emp.is_active),
    [employees],
  )

  const canManage =
    user?.role === 'director' ||
    user?.role === 'system_manager' ||
    user?.role === 'dept_lead'

  const effectiveCreateAssigneeId =
    newAssigneeId || (activeEmployees.some((e) => e.id === user?.id) ? (user?.id ?? '') : (activeEmployees[0]?.id ?? ''))

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    setActionNotice(null)
    setActionError(null)

    const derivedDueDate = newEndAt ? newEndAt.slice(0, 10) : ''
    const validation = validateCreateTaskInput({
      project_id: newProjectId,
      assignee_id: effectiveCreateAssigneeId,
      title: newTitle,
      dod_criteria: newDod,
      priority: newPriority,
      est_hours: newEstHours,
      due_date: derivedDueDate,
      start_at: newStartAt ? new Date(newStartAt).toISOString() : null,
      end_at: newEndAt ? new Date(newEndAt).toISOString() : null,
    })

    if (!validation.ok) {
      setCreateError(validation.message)
      return
    }

    try {
      const created = await createTaskMutation.mutateAsync(validation.data)
      if (newTaskDrafts.length > 0 && user?.id) {
        await commitDraftAttachments({
          entityType: 'task',
          entityId: created.id,
          drafts: newTaskDrafts,
          userId: user.id,
        })
      }
      setCreateOpen(false)
      setNewTitle('')
      setNewDod('')
      setNewStartAt('')
      setNewEndAt('')
      setNewAssigneeId('')
      setNewTaskDrafts([])
      setActionNotice('Task created successfully.')
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create task.')
    }
  }

  const toDateTimeLocal = (iso: string | null | undefined) => {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  const openEditTask = (task: TaskRecord) => {
    setEditingTask(task)
    setEditTitle(task.title)
    setEditDod(task.dod_criteria)
    setEditDueDate(task.due_date)
    setEditStartAt(toDateTimeLocal(task.start_at))
    setEditEndAt(toDateTimeLocal(task.end_at))
    setEditEstHours(Number(task.est_hours))
    setEditPriority((task.priority as TaskPriority) || 'med')
    setEditStatus(task.status)
    setEditError(null)
    setActionNotice(null)
    setActionError(null)
  }

  const handleUpdateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTask) return
    setEditError(null)

    const validation = validateUpdateTaskInput({
      title: editTitle,
      dod_criteria: editDod,
      due_date: editDueDate,
      start_at: editStartAt ? new Date(editStartAt).toISOString() : null,
      end_at: editEndAt ? new Date(editEndAt).toISOString() : null,
      est_hours: editEstHours,
      priority: editPriority,
      status: editStatus,
    })

    if (!validation.ok) {
      setEditError(validation.message)
      return
    }

    try {
      await updateTaskMutation.mutateAsync({
        id: editingTask.id,
        input: validation.data,
      })
      setActionNotice(`Updated task "${editTitle.trim()}".`)
      setEditingTask(null)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update task.')
    }
  }

  const openReassignModal = (task: TaskRecord) => {
    setReassignTarget(task)
    setNextAssigneeId(
      activeEmployees.some((emp) => emp.id === task.assignee_id)
        ? task.assignee_id
        : (activeEmployees[0]?.id ?? ''),
    )
    setReassignError(null)
    setActionNotice(null)
    setActionError(null)
  }

  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reassignTarget) return
    setReassignError(null)

    if (!nextAssigneeId) {
      setReassignError('Select an active employee to reassign this task.')
      return
    }

    try {
      await reassignTaskMutation.mutateAsync({
        id: reassignTarget.id,
        assigneeId: nextAssigneeId,
      })
      const assigneeLabel = resolveTaskAssigneeName(nextAssigneeId, employeesById)
      setActionNotice(`Reassigned "${reassignTarget.title}" to ${assigneeLabel}.`)
      setReassignTarget(null)
    } catch (err) {
      setReassignError(err instanceof Error ? err.message : 'Failed to reassign task.')
    }
  }

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return
    setActionError(null)
    setActionNotice(null)
    try {
      await archiveTaskMutation.mutateAsync(archiveTarget.id)
      setActionNotice(`Archived task "${archiveTarget.title}".`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to archive task.')
    } finally {
      setArchiveTarget(null)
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

      {actionNotice ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {actionNotice}
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {actionError}
        </div>
      ) : null}

      {createOpen && canManage ? (
        <form onSubmit={handleCreate} noValidate className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
          <select
            aria-label="Project"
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
          <select
            aria-label="Assignee"
            value={effectiveCreateAssigneeId}
            onChange={(e) => setNewAssigneeId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Select Active Assignee</option>
            {activeEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name} ({emp.department || 'Unassigned'})
              </option>
            ))}
          </select>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Start Date & Time (Optional)</label>
            <input
              type="datetime-local"
              value={newStartAt}
              onChange={(e) => setNewStartAt(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">End Date & Time (Due) *</label>
            <input
              type="datetime-local"
              required
              value={newEndAt}
              min={newStartAt || undefined}
              onChange={(e) => setNewEndAt(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="flex items-end gap-2">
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
          <div className="sm:col-span-3">
            <AttachmentUploader
              entityType="task"
              drafts={newTaskDrafts}
              onDraftsChange={setNewTaskDrafts}
              title="Task Requirements & Reference Attachments"
              compact
            />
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

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-[200px] flex-1">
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
          aria-label="Filter by project"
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
          aria-label="Filter by assignee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All Assignees</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.full_name}
            </option>
          ))}
        </select>

        {canManage ? (
          <select
            aria-label="Filter by archive status"
            value={archiveFilter}
            onChange={(e) => setArchiveFilter(e.target.value as 'active' | 'archived')}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="active">Active Tasks</option>
            <option value="archived">Archived Tasks</option>
          </select>
        ) : null}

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
                <th className="px-4 py-3 font-medium">Assigned By</th>
                <th className="px-4 py-3 font-medium">Assigned To</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">Status</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">Priority</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">Schedule</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Est. Hrs</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tasks.map((task) => {
                const assignedByLabel = formatUserAttribution(task.assigned_by, attributionById, 'N/A')
                const assignedToLabel = formatUserAttribution(task.assignee_id, attributionById, 'N/A')
                return (
                  <tr key={task.id} className="align-middle hover:bg-muted/30">
                    <td className="max-w-xs px-4 py-3">
                      <div className="flex items-center gap-2 font-medium">
                        <span className="font-mono text-xs text-muted-foreground shrink-0">
                          {formatShortCode('TSK', task.id, task.short_code)}
                        </span>
                        <span className="truncate">{task.title}</span>
                        {task.is_blocker ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        ) : null}
                      </div>
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-muted-foreground">
                      {projectMap.get(task.project_id) ?? task.project_id}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{assignedByLabel}</td>
                    <td className="px-4 py-3 text-xs text-foreground">{assignedToLabel}</td>
                    <td className="whitespace-nowrap px-4 py-3 capitalize">{task.status.replace('_', ' ')}</td>
                    <td className="whitespace-nowrap px-4 py-3 capitalize">{task.priority}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                      <div>{task.due_date}</div>
                      {task.start_at || task.end_at ? (
                        <div className="text-[11px] text-muted-foreground">
                          {task.start_at ? new Date(task.start_at).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                          {' → '}
                          {task.end_at ? new Date(task.end_at).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                        </div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{task.est_hours}h</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {!task.deleted_at ? (
                          <Link to={`/tasks/${task.id}`}>
                            <Button type="button" variant="outline" size="sm">
                              <Eye className="mr-1.5 h-3.5 w-3.5" />
                              View
                            </Button>
                          </Link>
                        ) : null}
                        {canManage ? (
                          task.deleted_at ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={restoreTaskMutation.isPending}
                              onClick={async () => {
                                setActionError(null)
                                try {
                                  await restoreTaskMutation.mutateAsync(task.id)
                                  setActionNotice(`Restored task "${task.title}".`)
                                } catch (err) {
                                  setActionError(
                                    err instanceof Error ? err.message : 'Failed to restore task.',
                                  )
                                }
                              }}
                            >
                              <ArchiveRestore className="mr-1.5 h-3.5 w-3.5" />
                              Restore
                            </Button>
                          ) : (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openEditTask(task)}
                              >
                                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openReassignModal(task)}
                              >
                                <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                                Reassign
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={archiveTaskMutation.isPending}
                                onClick={() => setArchiveTarget(task)}
                              >
                                <Archive className="mr-1.5 h-3.5 w-3.5" />
                                Archive
                              </Button>
                            </>
                          )
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {editingTask ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleUpdateTask}
            noValidate
            className="w-full max-w-lg space-y-4 rounded-lg border bg-background p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold">Edit Task</h2>
            <div>
              <label className="block text-sm font-medium">Title *</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Definition of Done *</label>
              <input
                type="text"
                value={editDod}
                onChange={(e) => setEditDod(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="blocked">Blocked</option>
                  <option value="review">Review</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium">Priority</label>
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="med">Med</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium">Due Date *</label>
                <input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">Estimated Hours *</label>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={editEstHours}
                  onChange={(e) => setEditEstHours(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">Start Date & Time</label>
                <input
                  type="datetime-local"
                  value={editStartAt}
                  onChange={(e) => setEditStartAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">End Date & Time</label>
                <input
                  type="datetime-local"
                  value={editEndAt}
                  min={editStartAt || undefined}
                  onChange={(e) => setEditEndAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
            </div>
            <AttachmentUploader
              entityType="task"
              entityId={editingTask.id}
              title="Task Requirements & Reference Attachments"
              compact
            />
            <AttachmentUploader
              entityType="task_submission"
              entityId={editingTask.id}
              title="Employee Submission Reports & Proof"
              readOnly
              compact
              hideWhenEmpty
            />
            {editError ? <p className="text-xs text-destructive">{editError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingTask(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateTaskMutation.isPending}>
                {updateTaskMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {reassignTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleReassignSubmit}
            className="w-full max-w-md space-y-4 rounded-lg border bg-background p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold">Reassign Task</h2>
            <p className="text-sm text-muted-foreground">{reassignTarget.title}</p>
            <div>
              <label className="block text-sm font-medium">Active Employee</label>
              <select
                value={nextAssigneeId}
                onChange={(e) => setNextAssigneeId(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select Employee</option>
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.department || 'Unassigned'})
                  </option>
                ))}
              </select>
            </div>
            {reassignError ? <p className="text-xs text-destructive">{reassignError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReassignTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={reassignTaskMutation.isPending}>
                {reassignTaskMutation.isPending ? 'Reassigning...' : 'Confirm Reassign'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null)
        }}
        title="Archive task?"
        description={`Archive "${archiveTarget?.title ?? ''}"? Archived tasks are hidden from active task views.`}
        confirmLabel="Archive Task"
        destructive
        onConfirm={() => {
          void handleConfirmArchive()
        }}
      />
    </main>
  )
}
