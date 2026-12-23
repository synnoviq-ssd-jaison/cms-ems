import { z } from 'zod'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'

export function isValidKolkataTargetDate(
  dateStr: string,
  now: Date = new Date(),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false
  }
  const parsed = new Date(`${dateStr}T00:00:00+05:30`)
  if (Number.isNaN(parsed.getTime())) {
    return false
  }
  return dateStr >= getKolkataDateString(now)
}

export const ALLOCATION_TYPES = ['department', 'team', 'employee'] as const
export type AllocationType = (typeof ALLOCATION_TYPES)[number]

export const convertLeadSchema = z
  .object({
    lead: z.string().uuid('Valid lead ID is required.'),
    project_name: z
      .string()
      .trim()
      .min(2, 'Project name must be at least 2 characters.'),
    target_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Target date must be in YYYY-MM-DD format.')
      .refine((val) => isValidKolkataTargetDate(val), {
        message: 'Target date cannot be in the past (Asia/Kolkata).',
      }),
    allocation_type: z.enum(ALLOCATION_TYPES).optional(),
    allocated_department: z.string().trim().optional(),
    allocated_team_id: z.string().uuid().optional().or(z.literal('')),
    allocated_user_id: z.string().uuid().optional().or(z.literal('')),
    lead_owner_id: z.string().uuid().optional().or(z.literal('')),
    start_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format.')
      .optional()
      .or(z.literal('')),
    end_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format.')
      .optional()
      .or(z.literal('')),
    deadline: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Deadline must be in YYYY-MM-DD format.')
      .optional()
      .or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.start_date && data.target_date < data.start_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['target_date'],
        message: 'Deadline / End date must be on or after start date.',
      })
    }
    if (data.start_date && data.end_date && data.end_date < data.start_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['end_date'],
        message: 'End date must be on or after start date.',
      })
    }
    if (data.allocation_type === 'department' && !data.allocated_department) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allocated_department'],
        message: 'Select a department for department allocation.',
      })
    }
    if (data.allocation_type === 'team' && !data.allocated_team_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allocated_team_id'],
        message: 'Select a team for team allocation.',
      })
    }
    if (data.allocation_type === 'employee' && !data.allocated_user_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allocated_user_id'],
        message: 'Select an employee for employee allocation.',
      })
    }
  })

export type ConvertLeadPayload = z.input<typeof convertLeadSchema>
