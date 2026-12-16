import { z } from 'zod'

function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  )
}

const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || isValidIsoCalendarDate(val),
    'Enter a valid calendar date (YYYY-MM-DD).',
  )
  .nullable()
  .optional()

const optionalUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (val === '') return true
      try {
        const parsed = new URL(val)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      } catch {
        return false
      }
    },
    'Enter a valid http:// or https:// URL.',
  )
  .nullable()
  .optional()

export const projectStatusSchema = z.enum([
  'planned',
  'active',
  'on_hold',
  'completed',
  'cancelled',
])

export type ProjectStatus = z.infer<typeof projectStatusSchema>

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2, 'Project name must be at least 2 characters.'),
    scope_summary: z.string().trim().nullable().optional(),
    deliverables: z.string().trim().nullable().optional(),
    agreement_reference: z.string().trim().nullable().optional(),
    lead_owner_id: z.string().uuid('Valid owner ID is required.').optional(),
    start_date: optionalIsoDateSchema,
    target_end: optionalIsoDateSchema,
    status: projectStatusSchema,
    drive_folder_url: optionalUrlSchema,
  })
  .refine(
    (data) => {
      if (!data.start_date || !data.target_end) return true
      return data.target_end >= data.start_date
    },
    {
      message: 'Target end date must be on or after start date.',
      path: ['target_end'],
    },
  )

export const defectSeveritySchema = z.enum(['none', 'low', 'medium', 'high', 'critical'])

export type DefectSeverity = z.infer<typeof defectSeveritySchema>

const milestoneFieldsSchema = z.object({
  title: z.string().trim().min(2, 'Milestone title must be at least 2 characters.'),
  planned_date: z
    .string()
    .trim()
    .refine(isValidIsoCalendarDate, 'Planned date must be a valid YYYY-MM-DD date.'),
  actual_date: optionalIsoDateSchema,
  defect_severity: defectSeveritySchema.default('none'),
  test_evidence_url: optionalUrlSchema,
  completed_deliverables: z.string().trim().nullable().optional(),
  handover_url: optionalUrlSchema,
})

export const createMilestoneSchema = milestoneFieldsSchema.extend({
  project_id: z.string().uuid('Valid project ID is required.'),
})

export const updateMilestoneSchema = milestoneFieldsSchema.partial()

export const qaSignoffSchema = z.object({
  defect_severity: defectSeveritySchema,
  test_evidence_url: optionalUrlSchema,
  completed_deliverables: z.string().trim().nullable().optional(),
  handover_url: optionalUrlSchema,
  client_accepted: z.boolean(),
})

export type UpdateProjectPayload = z.input<typeof updateProjectSchema>
export type CreateMilestonePayload = z.input<typeof createMilestoneSchema>
export type UpdateMilestonePayload = z.input<typeof updateMilestoneSchema>
export type QaSignoffPayload = z.input<typeof qaSignoffSchema>
