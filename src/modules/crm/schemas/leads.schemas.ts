import { z } from 'zod'

export const leadStageSchema = z.enum([
  'new',
  'contacted',
  'qualified',
  'proposal',
  'won',
  'lost',
])

export type DbLeadStage = z.infer<typeof leadStageSchema>

export const createLeadSchema = z.object({
  client_id: z.string().uuid().nullable().optional(),
  prospect_name: z.string().trim().min(2, 'Prospect name is required.'),
  contact_email: z.string().trim().email('Enter a valid email address.').nullable().optional(),
  contact_phone: z.string().trim().nullable().optional(),
  country: z.string().trim().nullable().optional(),
  title: z.string().trim().min(2, 'Lead title is required.'),
  source: z.string().trim().nullable().optional(),
  stage: leadStageSchema.default('new'),
  owner_id: z.string().uuid().optional(),
  next_followup_at: z.string().datetime({ offset: true }).nullable().optional(),
  next_action: z.string().trim().nullable().optional(),
  outcome: z.string().trim().nullable().optional(),
  proposal_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
  proposal_version: z.number().int().min(1).default(1),
})

export const updateLeadSchema = createLeadSchema.partial()

export const updateProposalSchema = z.object({
  proposal_url: z.string().trim().url('Enter a valid URL.').nullable(),
  proposal_version: z.number().int().min(1),
})

export type CreateLeadPayload = z.input<typeof createLeadSchema>
export type UpdateLeadPayload = z.input<typeof updateLeadSchema>
