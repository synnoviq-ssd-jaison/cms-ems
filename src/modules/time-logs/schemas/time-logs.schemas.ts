import { z } from 'zod'

export const startTimerSchema = z.object({
  task_id: z.string().uuid('Valid task ID is required.'),
  work_note: z.string().trim().max(500).optional(),
  is_billable: z.boolean().default(true),
})

export const stopTimerSchema = z.object({
  log_id: z.string().uuid('Valid time log ID is required.'),
})

export const verifyTimeLogSchema = z.object({
  log_id: z.string().uuid('Valid time log ID is required.'),
})

export type StartTimerPayload = z.input<typeof startTimerSchema>
export type StopTimerPayload = z.input<typeof stopTimerSchema>
export type VerifyTimeLogPayload = z.input<typeof verifyTimeLogSchema>
