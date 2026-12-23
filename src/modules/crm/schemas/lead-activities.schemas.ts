import { z } from 'zod'

export const activityChannelSchema = z.enum(['Call', 'Email', 'Meeting', 'Internal Note'])

export type ActivityChannel = z.infer<typeof activityChannelSchema>

export const DB_ACTIVITY_CHANNELS = ['call', 'email', 'meeting', 'note'] as const
export type DbActivityChannel = (typeof DB_ACTIVITY_CHANNELS)[number]

const CHANNEL_TO_DB: Record<string, DbActivityChannel> = {
  call: 'call',
  email: 'email',
  meeting: 'meeting',
  'internal note': 'note',
  note: 'note',
}

const DB_TO_CHANNEL_LABEL: Record<DbActivityChannel, ActivityChannel> = {
  call: 'Call',
  email: 'Email',
  meeting: 'Meeting',
  note: 'Internal Note',
}

/**
 * Normalizes UI activity channel labels to the lowercase values permitted by
 * `lead_activities_channel_check` ('call', 'email', 'meeting', 'note').
 */
export function normalizeActivityChannelForDb(channel: string): DbActivityChannel {
  const key = channel.trim().toLowerCase()
  return CHANNEL_TO_DB[key] ?? 'note'
}

export function formatActivityChannelLabel(channel: string): ActivityChannel {
  const normalized = normalizeActivityChannelForDb(channel)
  return DB_TO_CHANNEL_LABEL[normalized]
}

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
