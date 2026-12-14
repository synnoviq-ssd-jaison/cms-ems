import { z } from 'zod'

export const projectStatusSchema = z.enum([
  'planned',
  'active',
  'on_hold',
  'completed',
  'cancelled',
])

export type ProjectStatus = z.infer<typeof projectStatusSchema>

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters.'),
  scope_summary: z.string().trim().nullable().optional(),
  deliverables: z.string().trim().nullable().optional(),
  agreement_reference: z.string().trim().nullable().optional(),
  lead_owner_id: z.string().uuid('Valid owner ID is required.').optional(),
  start_date: z.string().nullable().optional(),
  target_end: z.string().nullable().optional(),
  status: projectStatusSchema,
  drive_folder_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
})

export const defectSeveritySchema = z.enum(['none', 'low', 'medium', 'high', 'critical'])

export type DefectSeverity = z.infer<typeof defectSeveritySchema>

export const createMilestoneSchema = z.object({
  project_id: z.string().uuid('Valid project ID is required.'),
  title: z.string().trim().min(2, 'Milestone title is required.'),
  planned_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Planned date must be YYYY-MM-DD.'),
  actual_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  defect_severity: defectSeveritySchema.default('none'),
  test_evidence_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
  completed_deliverables: z.string().trim().nullable().optional(),
  handover_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
})

export const updateMilestoneSchema = createMilestoneSchema.omit({ project_id: true }).partial()

export const qaSignoffSchema = z.object({
  defect_severity: defectSeveritySchema,
  test_evidence_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
  completed_deliverables: z.string().trim().nullable().optional(),
  handover_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
  client_accepted: z.boolean(),
})

export type UpdateProjectPayload = z.input<typeof updateProjectSchema>
export type CreateMilestonePayload = z.input<typeof createMilestoneSchema>
export type UpdateMilestonePayload = z.input<typeof updateMilestoneSchema>
export type QaSignoffPayload = z.input<typeof qaSignoffSchema>
