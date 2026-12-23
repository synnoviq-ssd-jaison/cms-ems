import { supabase } from '@/lib/supabase'
import { getCurrentAuthenticatedUser } from '@/modules/auth/services/auth.service'
import {
  normalizeActivityChannelForDb,
  type ActivityChannel,
  type CreateLeadActivityPayload,
} from '@/modules/crm/schemas/lead-activities.schemas'

export interface LeadActivityRecord {
  id: string
  lead_id: string
  actor_id: string
  channel: ActivityChannel | string
  summary: string
  created_at: string
  updated_at: string
}

export class LeadActivitiesModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'LeadActivitiesModuleError'
    this.code = code
  }
}

const ACTIVITY_COLUMNS =
  'id, lead_id, actor_id, channel, summary, created_at, updated_at'

export async function listLeadActivities(leadId: string): Promise<LeadActivityRecord[]> {
  const { data, error } = await supabase
    .from('lead_activities')
    .select(ACTIVITY_COLUMNS)
    .eq('lead_id', leadId)
    .order('created_at', { ascending: true })

  if (error) {
    throw new LeadActivitiesModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as LeadActivityRecord[]
}

export async function getLeadActivityById(id: string): Promise<LeadActivityRecord> {
  const { data, error } = await supabase
    .from('lead_activities')
    .select(ACTIVITY_COLUMNS)
    .eq('id', id)
    .single()

  if (error || !data) {
    throw new LeadActivitiesModuleError('NOT_FOUND', error?.message ?? 'Activity not found.')
  }

  return data as LeadActivityRecord
}

export async function createLeadActivity(
  input: CreateLeadActivityPayload,
): Promise<LeadActivityRecord> {
  const authResult = await getCurrentAuthenticatedUser()
  if (!authResult?.user) {
    throw new LeadActivitiesModuleError(
      'UNAUTHORIZED',
      'You must be signed in to log an activity.',
    )
  }

  const { data, error } = await supabase
    .from('lead_activities')
    .insert({
      lead_id: input.lead_id,
      actor_id: authResult.user.id,
      channel: normalizeActivityChannelForDb(input.channel),
      summary: input.summary.trim(),
    })
    .select(ACTIVITY_COLUMNS)
    .single()

  if (error || !data) {
    throw new LeadActivitiesModuleError(
      'CREATE_FAILED',
      error?.message ?? 'Failed to create activity.',
    )
  }

  return data as LeadActivityRecord
}
