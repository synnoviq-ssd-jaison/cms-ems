import { supabase } from '@/lib/supabase'
import type {
  CreateTaskPayload,
  TaskPriority,
  TaskStatus,
  UpdateMyTaskPayload,
  UpdateTaskPayload,
} from '@/modules/tasks/schemas/tasks.schemas'

export interface TaskRecord {
  id: string
  short_code?: string | null
  project_id: string
  milestone_id: string | null
  assignee_id: string
  assigned_by?: string | null
  title: string
  dod_criteria: string
  priority: TaskPriority | string
  est_hours: number
  status: TaskStatus
  due_date: string
  start_at?: string | null
  end_at?: string | null
  blocked_by_task_id: string | null
  is_blocker: boolean
  blocker_reason: string | null
  blocker_impact: string | null
  blocker_raised_at: string | null
  blocker_target_at: string | null
  blocker_resolved_at: string | null
  blocker_resolution: string | null
  is_revision: boolean
  feedback_source: string | null
  feedback_date: string | null
  feedback_type: string | null
  feedback_scope_impact: string | null
  revision_approval: string
  evidence_url: string | null
  next_action: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface TaskFilters {
  search?: string
  projectId?: string
  assigneeId?: string
  status?: 'all' | TaskStatus
  priority?: 'all' | TaskPriority
}

export class TasksModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'TasksModuleError'
    this.code = code
  }
}

const TASK_COLUMNS =
  'id, short_code, project_id, milestone_id, assignee_id, assigned_by, title, dod_criteria, priority, est_hours, status, due_date, start_at, end_at, blocked_by_task_id, is_blocker, blocker_reason, blocker_impact, blocker_raised_at, blocker_target_at, blocker_resolved_at, blocker_resolution, is_revision, feedback_source, feedback_date, feedback_type, feedback_scope_impact, revision_approval, evidence_url, next_action, deleted_at, created_at, updated_at'

async function assertAssigneeActive(assigneeId: string): Promise<void> {
  const { data, error } = await supabase
    .from('users')
    .select('id, is_active')
    .eq('id', assigneeId)
    .maybeSingle()

  if (error || !data) {
    throw new TasksModuleError('INVALID_ASSIGNEE', 'Selected assignee was not found.')
  }

  if (!data.is_active) {
    throw new TasksModuleError(
      'INACTIVE_ASSIGNEE',
      'Cannot assign a new task to an inactive employee.',
    )
  }
}

export async function listTasks(filters: TaskFilters = {}): Promise<TaskRecord[]> {
  let query = supabase
    .from('tasks')
    .select(TASK_COLUMNS)
    .is('deleted_at', null)
    .order('due_date', { ascending: true })

  if (filters.projectId && filters.projectId !== 'all') {
    query = query.eq('project_id', filters.projectId)
  }
  if (filters.assigneeId && filters.assigneeId !== 'all') {
    query = query.eq('assignee_id', filters.assigneeId)
  }
  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status)
  }
  if (filters.priority && filters.priority !== 'all') {
    query = query.eq('priority', filters.priority)
  }

  const trimmedSearch = filters.search?.trim()
  if (trimmedSearch) {
    query = query.ilike('title', `%${trimmedSearch}%`)
  }

  const { data, error } = await query
  if (error) {
    throw new TasksModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as TaskRecord[]
}

export async function listMyTasks(userId: string): Promise<TaskRecord[]> {
  return listTasks({ assigneeId: userId })
}

export async function getTaskById(id: string): Promise<TaskRecord> {
  const { data, error } = await supabase
    .from('tasks')
    .select(TASK_COLUMNS)
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) {
    throw new TasksModuleError('NOT_FOUND', error?.message ?? 'Task not found.')
  }

  return data as TaskRecord
}

export async function createTask(input: CreateTaskPayload): Promise<TaskRecord> {
  await assertAssigneeActive(input.assignee_id)

  const taskId = crypto.randomUUID()

  const { error: insertError } = await supabase
    .from('tasks')
    .insert({
      id: taskId,
      project_id: input.project_id,
      milestone_id: input.milestone_id ?? null,
      assignee_id: input.assignee_id,
      title: input.title.trim(),
      dod_criteria: input.dod_criteria.trim(),
      priority: input.priority ?? 'med',
      est_hours: input.est_hours,
      status: input.status ?? 'todo',
      due_date: input.due_date,
      start_at: input.start_at ?? null,
      end_at: input.end_at ?? null,
      next_action: input.next_action?.trim() || null,
    })

  if (insertError) {
    throw new TasksModuleError('CREATE_FAILED', insertError.message)
  }

  const { data, error: selectError } = await supabase
    .from('tasks')
    .select(TASK_COLUMNS)
    .eq('id', taskId)
    .single()

  if (selectError || !data) {
    throw new TasksModuleError('CREATE_FAILED', selectError?.message ?? 'Failed to fetch created task.')
  }

  return data as TaskRecord
}

export async function updateTask(id: string, input: UpdateTaskPayload): Promise<TaskRecord> {
  if (input.assignee_id) {
    await assertAssigneeActive(input.assignee_id)
  }

  const payload: Record<string, unknown> = {}
  if (input.project_id !== undefined) payload.project_id = input.project_id
  if (input.milestone_id !== undefined) payload.milestone_id = input.milestone_id
  if (input.assignee_id !== undefined) payload.assignee_id = input.assignee_id
  if (input.title !== undefined) payload.title = input.title.trim()
  if (input.dod_criteria !== undefined) payload.dod_criteria = input.dod_criteria.trim()
  if (input.priority !== undefined) payload.priority = input.priority
  if (input.est_hours !== undefined) payload.est_hours = input.est_hours
  if (input.status !== undefined) payload.status = input.status
  if (input.due_date !== undefined) payload.due_date = input.due_date
  if (input.start_at !== undefined) payload.start_at = input.start_at ?? null
  if (input.end_at !== undefined) payload.end_at = input.end_at ?? null
  if (input.next_action !== undefined) payload.next_action = input.next_action?.trim() || null

  const { data, error } = await supabase
    .from('tasks')
    .update(payload)
    .eq('id', id)
    .select(TASK_COLUMNS)
    .single()

  if (error || !data) {
    throw new TasksModuleError('UPDATE_FAILED', error?.message ?? 'Failed to update task.')
  }

  return data as TaskRecord
}

export async function reassignTask(id: string, assigneeId: string): Promise<TaskRecord> {
  return updateTask(id, { assignee_id: assigneeId })
}

export async function updateMyTask(input: UpdateMyTaskPayload): Promise<void> {
  const { error } = await supabase.rpc('update_my_task', {
    task: input.task,
    next_status: input.next_status,
    note: input.note ?? '',
    proof: input.proof ?? '',
  })

  if (error) {
    throw new TasksModuleError('RPC_ERROR', error.message)
  }
}

export async function archiveTask(id: string): Promise<void> {
  const { error } = await supabase.rpc('archive_task', {
    p_task_id: id,
  })

  if (error) {
    throw new TasksModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function restoreTask(id: string): Promise<void> {
  const { error } = await supabase.rpc('restore_task', {
    p_task_id: id,
  })

  if (error) {
    throw new TasksModuleError('RESTORE_FAILED', error.message)
  }
}

export async function listArchivedTasks(): Promise<TaskRecord[]> {
  const { data, error } = await supabase.rpc('list_archived_tasks')
  if (error) {
    throw new TasksModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as TaskRecord[]
}
