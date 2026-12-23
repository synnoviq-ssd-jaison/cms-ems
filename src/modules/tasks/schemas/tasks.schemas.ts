import { z } from 'zod'

export const taskStatusSchema = z.enum([
  'todo',
  'in_progress',
  'blocked',
  'review',
  'done',
])

export const taskPrioritySchema = z.enum(['low', 'med', 'high', 'critical'])

export type TaskStatus = z.infer<typeof taskStatusSchema>
export type TaskPriority = z.infer<typeof taskPrioritySchema>

const baseTaskObjectSchema = z.object({
  project_id: z.string().uuid('Valid project ID is required.'),
  milestone_id: z.string().uuid().nullable().optional(),
  assignee_id: z.string().uuid('Valid assignee ID is required.'),
  title: z.string().trim().min(2, 'Task title is required.'),
  dod_criteria: z.string().trim().min(2, 'Definition of Done criteria is required.'),
  priority: taskPrioritySchema.default('med'),
  est_hours: z.number().min(0.5, 'Minimum 0.5 hours').max(500, 'Maximum 500 hours'),
  status: taskStatusSchema.default('todo'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD.'),
  start_at: z.string().datetime({ offset: true }).nullable().optional(),
  end_at: z.string().datetime({ offset: true }).nullable().optional(),
  next_action: z.string().trim().nullable().optional(),
})

export const createTaskSchema = baseTaskObjectSchema.refine(
  (data) => {
    if (!data.start_at || !data.end_at) return true
    return new Date(data.end_at).getTime() > new Date(data.start_at).getTime()
  },
  {
    message: 'End date and time must be after start date and time.',
    path: ['end_at'],
  },
)

export const updateTaskSchema = baseTaskObjectSchema.partial().refine(
  (data) => {
    if (!data.start_at || !data.end_at) return true
    return new Date(data.end_at).getTime() > new Date(data.start_at).getTime()
  },
  {
    message: 'End date and time must be after start date and time.',
    path: ['end_at'],
  },
)

export const updateMyTaskSchema = z.object({
  task: z.string().uuid('Valid task ID is required.'),
  next_status: z.enum(['todo', 'in_progress', 'blocked', 'review']),
  note: z.string().trim().default(''),
  proof: z.string().trim().default(''),
})

export type CreateTaskPayload = z.input<typeof createTaskSchema>
export type UpdateTaskPayload = z.input<typeof updateTaskSchema>
export type UpdateMyTaskPayload = z.input<typeof updateMyTaskSchema>
