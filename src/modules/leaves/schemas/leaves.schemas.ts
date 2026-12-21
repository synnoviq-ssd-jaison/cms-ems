import { z } from 'zod'

export const reviewStatusSchema = z.enum(['pending', 'approved', 'rejected'])
export const leaveDecisionSchema = z.enum(['approved', 'rejected'])

export type ReviewStatus = z.infer<typeof reviewStatusSchema>
export type LeaveDecision = z.infer<typeof leaveDecisionSchema>

export const createLeaveSchema = z
  .object({
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD.'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD.'),
    leave_type: z.string().trim().min(2, 'Leave type is required.'),
    reason: z.string().trim().optional(),
    document_url: z.string().trim().optional().nullable(),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: 'End date must be on or after start date.',
    path: ['end_date'],
  })

export const reviewLeaveSchema = z.object({
  leave_id: z.string().uuid('Valid leave ID is required.'),
  decision: leaveDecisionSchema,
  note: z.string().trim().optional().nullable(),
})

export type CreateLeavePayload = z.input<typeof createLeaveSchema>
export type ReviewLeavePayload = z.input<typeof reviewLeaveSchema>
