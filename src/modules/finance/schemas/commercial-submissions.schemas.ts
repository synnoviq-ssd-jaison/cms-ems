import { z } from 'zod'

export const commercialDecisionSchema = z.enum(['approved', 'rejected'])
export const commercialStatusSchema = z.enum(['pending', 'approved', 'rejected'])

export type CommercialDecision = z.infer<typeof commercialDecisionSchema>
export type CommercialStatus = z.infer<typeof commercialStatusSchema>

export const createCommercialSubmissionSchema = z.object({
  title: z.string().trim().min(2, 'Submission title is required.'),
  project_id: z.string().uuid().nullable().optional(),
  evidence_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
})

export const reviewCommercialSchema = z.object({
  submission: z.string().uuid('Valid submission ID is required.'),
  decision: commercialDecisionSchema,
  amount: z.number().min(0, 'Amount must be non-negative.'),
  project: z.string().uuid().nullable().optional(),
  note: z.string().trim().default(''),
})

export type CreateCommercialSubmissionPayload = z.input<typeof createCommercialSubmissionSchema>
export type ReviewCommercialPayload = z.input<typeof reviewCommercialSchema>
