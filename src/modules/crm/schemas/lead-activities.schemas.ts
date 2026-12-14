import { z } from 'zod'

export const activityChannelSchema = z.enum(['Call', 'Email', 'Meeting', 'Internal Note'])

export type ActivityChannel = z.infer<typeof activityChannelSchema>

export const createLeadActivitySchema = z.object({
  lead_id: z.string().uuid('Valid lead ID is required.'),
  channel: activityChannelSchema,
  summary: z.string().trim().min(2, 'Activity summary must be at least 2 characters.'),
})

export const followupBucketSchema = z.enum(['today', 'upcoming', 'overdue', 'all'])

export const followupFilterSchema = z.object({
  bucket: followupBucketSchema.default('all'),
  ownerId: z.string().uuid().optional(),
})

export type CreateLeadActivityPayload = z.input<typeof createLeadActivitySchema>
export type FollowupFilterPayload = z.input<typeof followupFilterSchema>
