import { z } from 'zod'

export const commercialDecisionSchema = z.enum(['approved', 'rejected'])
export const commercialStatusSchema = z.enum(['pending', 'approved', 'rejected'])
export const commercialSubmissionTypeSchema = z.enum(['proposal', 'money_request'])

export type CommercialDecision = z.infer<typeof commercialDecisionSchema>
export type CommercialStatus = z.infer<typeof commercialStatusSchema>
export type CommercialSubmissionType = z.infer<typeof commercialSubmissionTypeSchema>

export const createCommercialSubmissionSchema = z
  .object({
    title: z.string().trim().min(2, 'Submission title is required.'),
    submission_type: commercialSubmissionTypeSchema.default('proposal'),
    requested_amount: z
      .number()
      .min(0, 'Requested amount must be non-negative.')
      .nullable()
      .optional(),
    project_id: z.string().uuid().nullable().optional(),
    evidence_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
  })
  .refine(
    (data) =>
      data.submission_type !== 'money_request' ||
      (data.requested_amount !== null &&
        data.requested_amount !== undefined &&
        data.requested_amount > 0),
    {
      message: 'Enter a positive Requested Amount (INR) for money requests.',
      path: ['requested_amount'],
    },
  )

export const reviewCommercialSchema = z.object({
  submission: z.string().uuid('Valid submission ID is required.'),
  decision: commercialDecisionSchema,
  amount: z.number().min(0, 'Amount must be non-negative.'),
  project: z.string().uuid().nullable().optional(),
  note: z.string().trim().default(''),
})

export type CreateCommercialSubmissionPayload = z.input<typeof createCommercialSubmissionSchema>
export type ReviewCommercialPayload = z.input<typeof reviewCommercialSchema>
