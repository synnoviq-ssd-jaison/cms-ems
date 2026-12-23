import {
  createTaskSchema,
  updateMyTaskSchema,
  updateTaskSchema,
  type CreateTaskPayload,
  type TaskStatus,
  type UpdateMyTaskPayload,
  type UpdateTaskPayload,
} from '@/modules/tasks/schemas/tasks.schemas'
import type { EmployeeRecord } from '@/modules/users/types/users.types'

export function requiresTransitionDetails(status: TaskStatus): boolean {
  return status === 'blocked' || status === 'review'
}

export function validateCreateTaskInput(
  input: CreateTaskPayload,
): { ok: true; data: CreateTaskPayload } | { ok: false; message: string } {
  const parsed = createTaskSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid task input.',
    }
  }
  return { ok: true, data: parsed.data }
}

export function validateUpdateTaskInput(
  input: UpdateTaskPayload,
): { ok: true; data: UpdateTaskPayload } | { ok: false; message: string } {
  const parsed = updateTaskSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid task update values.',
    }
  }
  return { ok: true, data: parsed.data }
}

export function validateMyTaskTransition(
  input: UpdateMyTaskPayload,
): { ok: true; data: UpdateMyTaskPayload } | { ok: false; message: string } {
  const parsed = updateMyTaskSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Invalid task status update.',
    }
  }

  const normalizedNote = (parsed.data.note ?? '').trim()
  const normalizedProof = (parsed.data.proof ?? '').trim()

  if (parsed.data.next_status === 'blocked' && normalizedNote.length < 3) {
    return {
      ok: false,
      message: 'Provide a blocker reason note (at least 3 characters) when marking a task as blocked.',
    }
  }

  if (parsed.data.next_status === 'review' && normalizedProof.length < 3) {
    return {
      ok: false,
      message: 'Provide Definition of Done proof (at least 3 characters) before submitting for review.',
    }
  }

  return {
    ok: true,
    data: {
      task: parsed.data.task,
      next_status: parsed.data.next_status,
      note: normalizedNote,
      proof: normalizedProof,
    },
  }
}

export function resolveTaskAssigneeName(
  assigneeId: string,
  employeesById: ReadonlyMap<string, Pick<EmployeeRecord, 'full_name'>>,
): string {
  return employeesById.get(assigneeId)?.full_name ?? assigneeId
}
