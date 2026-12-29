import { beforeEach, describe, expect, it, vi } from 'vitest'
import tasksPageSource from '@/modules/tasks/pages/TasksPage.tsx?raw'
import taskDetailsPageSource from '@/modules/tasks/pages/TaskDetailsPage.tsx?raw'
import myTasksPageSource from '@/modules/tasks/pages/MyTasksPage.tsx?raw'
import { createTaskSchema, updateMyTaskSchema } from '@/modules/tasks/schemas/tasks.schemas'
import {
  TasksModuleError,
  archiveTask,
  createTask,
  listTasks,
  reassignTask,
  updateMyTask,
  updateTask,
} from '@/modules/tasks/services/tasks.service'
import {
  requiresTransitionDetails,
  resolveTaskAssigneeName,
  validateCreateTaskInput,
  validateMyTaskTransition,
  validateUpdateTaskInput,
} from '@/modules/tasks/utils/task-helpers'

const mockOrder = vi.fn()
const mockSingle = vi.fn()
const mockMaybeSingle = vi.fn()
const mockEq = vi.fn()
const mockInsert = vi.fn()
const mockUpdate = vi.fn()
const mockRpc = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (table: string) => {
      if (table === 'users') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: (...args: unknown[]) => mockMaybeSingle(...args),
            }),
          }),
        }
      }
      return {
        select: () => ({
          is: () => ({
            order: (...args: unknown[]) => mockOrder(...args),
          }),
          eq: (...eqArgs: unknown[]) => {
            mockEq(...eqArgs)
            return {
              single: (...sArgs: unknown[]) => mockSingle(...sArgs),
            }
          },
        }),
        insert: (...args: unknown[]) => mockInsert(...args),
        update: (...args: unknown[]) => {
          mockUpdate(...args)
          return {
            eq: (...eqArgs: unknown[]) => {
              mockEq(...eqArgs)
              return {
                select: () => ({
                  single: (...sArgs: unknown[]) => mockSingle(...sArgs),
                }),
              }
            },
          }
        },
      }
    },
  },
}))

const syntheticTask = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  project_id: '550e8400-e29b-41d4-a716-446655440000',
  milestone_id: null,
  assignee_id: '550e8400-e29b-41d4-a716-446655440002',
  title: 'Build Auth Guard',
  dod_criteria: 'Unit tests pass',
  priority: 'high',
  est_hours: 4,
  status: 'todo' as const,
  due_date: '2026-12-20',
  blocked_by_task_id: null,
  is_blocker: false,
  blocker_reason: null,
  blocker_impact: null,
  blocker_raised_at: null,
  blocker_target_at: null,
  blocker_resolved_at: null,
  blocker_resolution: null,
  is_revision: false,
  feedback_source: null,
  feedback_date: null,
  feedback_type: null,
  feedback_scope_impact: null,
  revision_approval: 'pending',
  evidence_url: null,
  next_action: null,
  deleted_at: null,
  created_at: '2026-12-14T00:00:00Z',
  updated_at: '2026-12-14T00:00:00Z',
}

describe('tasks module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockMaybeSingle.mockResolvedValue({
      data: { id: syntheticTask.assignee_id, is_active: true },
      error: null,
    })
    mockOrder.mockResolvedValue({ data: [syntheticTask], error: null })
    mockInsert.mockResolvedValue({ error: null })
    mockSingle.mockResolvedValue({ data: syntheticTask, error: null })
    mockEq.mockResolvedValue({ error: null })
    mockRpc.mockResolvedValue({ error: null })
  })

  it('validates task creation and update_my_task schemas', () => {
    expect(
      createTaskSchema.safeParse({
        project_id: syntheticTask.project_id,
        assignee_id: syntheticTask.assignee_id,
        title: 'Build Auth Guard',
        dod_criteria: 'Unit tests pass',
        est_hours: 4,
        due_date: '2026-12-20',
      }).success,
    ).toBe(true)

    expect(
      updateMyTaskSchema.safeParse({
        task: syntheticTask.id,
        next_status: 'in_progress',
        note: 'Started',
        proof: '',
      }).success,
    ).toBe(true)
  })

  it('lists, creates, reassigns, and archives tasks without select()', async () => {
    const tasks = await listTasks()
    expect(tasks).toHaveLength(1)

    const created = await createTask({
      project_id: syntheticTask.project_id,
      assignee_id: syntheticTask.assignee_id,
      title: 'Build Auth Guard',
      dod_criteria: 'Unit tests pass',
      est_hours: 4,
      due_date: '2026-12-20',
    })
    expect(created.id).toBe(syntheticTask.id)

    await reassignTask(syntheticTask.id, syntheticTask.assignee_id)
    expect(mockUpdate).toHaveBeenCalledWith({ assignee_id: syntheticTask.assignee_id })

    await archiveTask(syntheticTask.id)
    expect(mockRpc).toHaveBeenCalledWith('archive_task', {
      p_task_id: syntheticTask.id,
    })
  })

  it('rejects assigning new tasks to inactive employees', async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: 'inactive-emp', is_active: false },
      error: null,
    })

    await expect(
      createTask({
        project_id: syntheticTask.project_id,
        assignee_id: '550e8400-e29b-41d4-a716-446655440099',
        title: 'Blocked Task',
        dod_criteria: 'Done',
        est_hours: 2,
        due_date: '2026-12-20',
      }),
    ).rejects.toMatchObject({ code: 'INACTIVE_ASSIGNEE' })
  })

  it('calls update_my_task RPC with exact verified parameters', async () => {
    await updateMyTask({
      task: syntheticTask.id,
      next_status: 'review',
      note: 'Completed',
      proof: 'https://example.test/pr/1',
    })

    expect(mockRpc).toHaveBeenCalledWith('update_my_task', {
      task: syntheticTask.id,
      next_status: 'review',
      note: 'Completed',
      proof: 'https://example.test/pr/1',
    })
  })

  it('throws TasksModuleError on database errors', async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'RLS error' } })
    await expect(listTasks()).rejects.toBeInstanceOf(TasksModuleError)
  })

  it('generates a UUID, inserts without select(), and fetches by generated id', async () => {
    const created = await createTask({
      project_id: syntheticTask.project_id,
      assignee_id: syntheticTask.assignee_id,
      title: '  Build Auth Guard  ',
      dod_criteria: '  Unit tests pass  ',
      est_hours: 4,
      due_date: '2026-12-20',
    })

    expect(created).toEqual(syntheticTask)
    expect(mockInsert).toHaveBeenCalledTimes(1)
    const insertedPayload = mockInsert.mock.calls[0][0] as { id: string }
    expect(insertedPayload.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
    expect(mockEq).toHaveBeenCalledWith('id', insertedPayload.id)
  })

  it('handles INSERT failure without attempting post-insert SELECT', async () => {
    mockInsert.mockResolvedValueOnce({ error: { message: 'insert denied' } })

    await expect(
      createTask({
        project_id: syntheticTask.project_id,
        assignee_id: syntheticTask.assignee_id,
        title: 'Fail Insert',
        dod_criteria: 'Done',
        est_hours: 2,
        due_date: '2026-12-20',
      }),
    ).rejects.toMatchObject({ code: 'CREATE_FAILED', message: 'insert denied' })

    expect(mockInsert).toHaveBeenCalledTimes(1)
    expect(mockSingle).not.toHaveBeenCalled()
  })

  it('handles post-insert SELECT failure without retrying INSERT', async () => {
    mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'select denied' } })

    await expect(
      createTask({
        project_id: syntheticTask.project_id,
        assignee_id: syntheticTask.assignee_id,
        title: 'Fail Select',
        dod_criteria: 'Done',
        est_hours: 2,
        due_date: '2026-12-20',
      }),
    ).rejects.toMatchObject({ code: 'CREATE_FAILED', message: 'select denied' })

    expect(mockInsert).toHaveBeenCalledTimes(1)
    expect(mockSingle).toHaveBeenCalledTimes(1)
  })

  it('validates task creation/update inputs, wires update/reassign/archive UI, and resolves assignee names (Priority 1)', async () => {
    expect(
      validateCreateTaskInput({
        project_id: 'not-a-uuid',
        assignee_id: syntheticTask.assignee_id,
        title: 'Build Auth Guard',
        dod_criteria: 'Unit tests pass',
        est_hours: 4,
        due_date: '2026-12-20',
      }),
    ).toMatchObject({ ok: false })

    expect(
      validateUpdateTaskInput({
        title: 'A',
      }),
    ).toMatchObject({ ok: false })

    const updated = await updateTask(syntheticTask.id, { title: 'Updated Title' })
    expect(mockUpdate).toHaveBeenCalledWith({ title: 'Updated Title' })
    expect(updated.id).toBe(syntheticTask.id)

    const employeesById = new Map([[syntheticTask.assignee_id, { full_name: 'Alice Synthetic' }]])
    expect(resolveTaskAssigneeName(syntheticTask.assignee_id, employeesById)).toBe('Alice Synthetic')
    expect(resolveTaskAssigneeName('missing-id', employeesById)).toBe('missing-id')

    expect(tasksPageSource).toContain('useUpdateTaskMutation')
    expect(tasksPageSource).toContain('useReassignTaskMutation')
    expect(tasksPageSource).toContain('useArchiveTaskMutation')
    expect(tasksPageSource).toContain('useDirectoryEmployees')
    expect(tasksPageSource).toContain('validateCreateTaskInput')
    expect(tasksPageSource).not.toContain('Assignee UUID')
  })

  it('requires blocker notes for blocked and DoD proof for review transitions in MyTasks (Priority 2)', () => {
    expect(requiresTransitionDetails('blocked')).toBe(true)
    expect(requiresTransitionDetails('review')).toBe(true)
    expect(requiresTransitionDetails('done')).toBe(false)
    expect(requiresTransitionDetails('in_progress')).toBe(false)

    expect(
      updateMyTaskSchema.safeParse({
        task: syntheticTask.id,
        next_status: 'done' as never,
        note: 'Finished coding',
        proof: 'https://example.test/pr/12',
      }).success,
    ).toBe(false)

    expect(
      validateMyTaskTransition({
        task: syntheticTask.id,
        next_status: 'blocked',
        note: '  ',
        proof: '',
      }),
    ).toMatchObject({ ok: false })

    expect(
      validateMyTaskTransition({
        task: syntheticTask.id,
        next_status: 'review',
        note: 'Finished coding',
        proof: '',
      }),
    ).toMatchObject({ ok: false })

    expect(
      validateMyTaskTransition({
        task: syntheticTask.id,
        next_status: 'review',
        note: 'Finished coding',
        proof: 'https://example.test/pr/12',
      }),
    ).toEqual({
      ok: true,
      data: {
        task: syntheticTask.id,
        next_status: 'review',
        note: 'Finished coding',
        proof: 'https://example.test/pr/12',
      },
    })

    expect(myTasksPageSource).toContain('validateMyTaskTransition')
    expect(myTasksPageSource).not.toContain('<option value="done">')
  })

  it('throws TasksModuleError when archive_task RPC rejects unauthorized archiving', async () => {
    mockRpc.mockResolvedValueOnce({
      error: { message: 'Not authorized or task unavailable.' },
    })

    await expect(archiveTask(syntheticTask.id)).rejects.toMatchObject({
      code: 'ARCHIVE_FAILED',
      message: 'Not authorized or task unavailable.',
    })
  })

  it('keeps task reference attachments read-only for employees and formats timestamps in Asia/Kolkata', () => {
    expect(myTasksPageSource).toContain("timeZone: 'Asia/Kolkata'")
    expect(myTasksPageSource).toContain('readOnly')
    expect(taskDetailsPageSource).toContain("timeZone: 'Asia/Kolkata'")
    expect(taskDetailsPageSource).toContain("readOnly={user?.role === 'employee'}")
  })
})
