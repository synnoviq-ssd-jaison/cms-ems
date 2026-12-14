import { z } from 'zod'

export const leaveTypeSchema = z.enum(['Annual', 'Sick', 'Casual', 'Unpaid'])

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

export const createLeaveRequestSchema = z
  .object({
    employeeId: z.string().trim().min(1, 'Select an employee.'),
    leaveType: leaveTypeSchema,
    startDate: z
      .string()
      .trim()
      .regex(isoDatePattern, 'Enter a valid start date (YYYY-MM-DD).'),
    endDate: z
      .string()
      .trim()
      .regex(isoDatePattern, 'Enter a valid end date (YYYY-MM-DD).'),
    reason: z
      .string()
      .trim()
      .min(5, 'Reason must be at least 5 characters.')
      .max(500, 'Reason must be 500 characters or fewer.'),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date cannot be earlier than start date.',
    path: ['endDate'],
  })

export const leaveDecisionSchema = z.object({
  decisionNote: z
    .string()
    .trim()
    .max(300, 'Decision note must be 300 characters or fewer.'),
})

export const rejectLeaveDecisionSchema = z.object({
  decisionNote: z
    .string()
    .trim()
    .min(3, 'Provide a brief reason for rejecting this request.')
    .max(300, 'Decision note must be 300 characters or fewer.'),
})

export type CreateLeaveRequestFormValues = z.infer<
  typeof createLeaveRequestSchema
>
export type LeaveDecisionFormValues = z.infer<typeof leaveDecisionSchema>
