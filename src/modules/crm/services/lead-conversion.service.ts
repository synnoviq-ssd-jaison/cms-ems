import { supabase } from '@/lib/supabase'
import {
  convertLeadSchema,
  type ConvertLeadPayload,
} from '@/modules/crm/schemas/lead-conversion.schemas'

export interface ConvertLeadResult {
  projectId: string
}

export type LeadConversionErrorCode =
  | 'VALIDATION_ERROR'
  | 'ALREADY_CONVERTED'
  | 'INVALID_STAGE'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'RPC_ERROR'

export class LeadConversionError extends Error {
  readonly code: LeadConversionErrorCode

  constructor(code: LeadConversionErrorCode, message: string) {
    super(message)
    this.name = 'LeadConversionError'
    this.code = code
  }
}

function mapRpcError(message: string): LeadConversionError {
  const lower = message.toLowerCase()
  if (lower.includes('already') && lower.includes('convert')) {
    return new LeadConversionError('ALREADY_CONVERTED', 'This lead has already been converted.')
  }
  if (lower.includes('permission') || lower.includes('unauthorized') || lower.includes('not allowed')) {
    return new LeadConversionError('UNAUTHORIZED', 'You are not authorized to convert this lead.')
  }
  if (lower.includes('not found')) {
    return new LeadConversionError('NOT_FOUND', 'Lead not found.')
  }
  if (lower.includes('stage') || lower.includes('won')) {
    return new LeadConversionError('INVALID_STAGE', 'Lead is not eligible for conversion.')
  }
  return new LeadConversionError('RPC_ERROR', message)
}

export interface TeamOption {
  id: string
  name: string
  department: string
}

export async function listAllocationTeams(): Promise<TeamOption[]> {
  const { data, error } = await supabase
    .from('teams')
    .select('id, name, department')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (error) {
    return []
  }

  return (data ?? []) as TeamOption[]
}

export async function convertLead(input: ConvertLeadPayload): Promise<ConvertLeadResult> {
  const parsed = convertLeadSchema.safeParse(input)
  if (!parsed.success) {
    throw new LeadConversionError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid conversion input.',
    )
  }

  const { data, error } = await supabase.rpc('convert_lead', {
    lead: parsed.data.lead,
    project_name: parsed.data.project_name,
    target_date: parsed.data.target_date,
  })

  if (error) {
    throw mapRpcError(error.message)
  }

  if (typeof data !== 'string' || !data) {
    throw new LeadConversionError('RPC_ERROR', 'Conversion did not return a project ID.')
  }

  const updatePayload: Record<string, unknown> = {}
  if (parsed.data.allocation_type) {
    updatePayload.allocation_type = parsed.data.allocation_type
    updatePayload.allocated_department =
      parsed.data.allocation_type === 'department'
        ? parsed.data.allocated_department || null
        : null
    updatePayload.allocated_team_id =
      parsed.data.allocation_type === 'team'
        ? parsed.data.allocated_team_id || null
        : null
    updatePayload.allocated_user_id =
      parsed.data.allocation_type === 'employee'
        ? parsed.data.allocated_user_id || null
        : null
  }
  if (parsed.data.lead_owner_id) {
    updatePayload.lead_owner_id = parsed.data.lead_owner_id
  }
  if (parsed.data.start_date) {
    updatePayload.start_date = parsed.data.start_date
    updatePayload.end_date = parsed.data.end_date || parsed.data.target_date
    updatePayload.deadline = parsed.data.deadline || parsed.data.target_date
  }
  if (parsed.data.end_date) {
    updatePayload.end_date = parsed.data.end_date
    updatePayload.target_end = parsed.data.end_date
  }
  if (parsed.data.deadline) {
    updatePayload.deadline = parsed.data.deadline
  }

  if (Object.keys(updatePayload).length > 0) {
    const { error: updateError } = await supabase
      .from('projects')
      .update(updatePayload)
      .eq('id', data)

    if (updateError) {
      throw new LeadConversionError(
        'RPC_ERROR',
        `Project created, but failed to save allocation/schedule: ${updateError.message}`,
      )
    }
  }

  return { projectId: data }
}
