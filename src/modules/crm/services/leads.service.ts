import { supabase } from '@/lib/supabase'
import { getCurrentAuthenticatedUser } from '@/modules/auth/services/auth.service'
import type {
  CreateLeadPayload,
  DbLeadStage,
  UpdateLeadPayload,
} from '@/modules/crm/schemas/leads.schemas'

export interface LeadRecord {
  id: string
  short_code?: string | null
  client_id: string | null
  prospect_name: string
  contact_email?: string | null
  contact_phone?: string | null
  country: string | null
  title: string
  source: string | null
  stage: DbLeadStage
  owner_id: string
  assigned_by?: string | null
  next_followup_at: string | null
  next_action: string | null
  outcome: string | null
  proposal_url: string | null
  proposal_version: number
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface LeadFilters {
  search?: string
  stage?: 'all' | DbLeadStage
  ownerId?: string
}

export class LeadsModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'LeadsModuleError'
    this.code = code
  }
}

function extractLeadRow(
  data: unknown,
  code: string,
  fallbackMessage: string,
): LeadRecord {
  const row = Array.isArray(data) ? data[0] : data
  if (
    !row ||
    typeof row !== 'object' ||
    typeof (row as LeadRecord).id !== 'string' ||
    typeof (row as LeadRecord).title !== 'string'
  ) {
    throw new LeadsModuleError(code, fallbackMessage)
  }
  return row as LeadRecord
}

const LEAD_COLUMNS =
  'id, short_code, client_id, prospect_name, contact_email, contact_phone, country, title, source, stage, owner_id, assigned_by, next_followup_at, next_action, outcome, proposal_url, proposal_version, deleted_at, created_at, updated_at'

export async function listLeads(filters: LeadFilters = {}): Promise<LeadRecord[]> {
  let query = supabase
    .from('leads')
    .select(LEAD_COLUMNS)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })

  if (filters.stage && filters.stage !== 'all') {
    query = query.eq('stage', filters.stage)
  }

  if (filters.ownerId) {
    query = query.eq('owner_id', filters.ownerId)
  }

  const trimmedSearch = filters.search?.trim()
  if (trimmedSearch) {
    query = query.or(
      `prospect_name.ilike.%${trimmedSearch}%,title.ilike.%${trimmedSearch}%`,
    )
  }

  const { data, error } = await query
  if (error) {
    throw new LeadsModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as LeadRecord[]
}

export async function getLeadById(id: string): Promise<LeadRecord> {
  const { data, error } = await supabase
    .from('leads')
    .select(LEAD_COLUMNS)
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) {
    throw new LeadsModuleError('NOT_FOUND', error?.message ?? 'Lead not found.')
  }

  return extractLeadRow(data, 'NOT_FOUND', 'Lead not found.')
}

export async function createLead(input: CreateLeadPayload): Promise<LeadRecord> {
  const authResult = await getCurrentAuthenticatedUser()
  const currentUserId = authResult?.user?.id ?? null
  let ownerId = input.owner_id
  if (!ownerId) {
    if (!currentUserId) {
      throw new LeadsModuleError('UNAUTHORIZED', 'You must be signed in to create a lead.')
    }
    ownerId = currentUserId
  }

  const { data, error } = await supabase
    .from('leads')
    .insert({
      client_id: input.client_id ?? null,
      prospect_name: input.prospect_name.trim(),
      contact_email: input.contact_email?.trim() || null,
      contact_phone: input.contact_phone?.trim() || null,
      country: input.country?.trim() || null,
      title: input.title.trim(),
      source: input.source?.trim() || null,
      stage: input.stage ?? 'new',
      owner_id: ownerId,
      assigned_by: currentUserId ?? ownerId,
      next_followup_at: input.next_followup_at ?? null,
      next_action: input.next_action?.trim() || null,
      outcome: input.outcome?.trim() || null,
      proposal_url: input.proposal_url?.trim() || null,
      proposal_version: input.proposal_version ?? 1,
    })
    .select(LEAD_COLUMNS)
    .single()

  if (error || !data) {
    throw new LeadsModuleError('CREATE_FAILED', error?.message ?? 'Failed to create lead.')
  }

  return extractLeadRow(data, 'CREATE_FAILED', 'Lead was not returned after creation.')
}

export async function updateLead(id: string, input: UpdateLeadPayload): Promise<LeadRecord> {
  const payload: Record<string, unknown> = {}
  if (input.client_id !== undefined) payload.client_id = input.client_id
  if (input.prospect_name !== undefined) payload.prospect_name = input.prospect_name.trim()
  if (input.contact_email !== undefined) payload.contact_email = input.contact_email?.trim() || null
  if (input.contact_phone !== undefined) payload.contact_phone = input.contact_phone?.trim() || null
  if (input.country !== undefined) payload.country = input.country?.trim() || null
  if (input.title !== undefined) payload.title = input.title.trim()
  if (input.source !== undefined) payload.source = input.source?.trim() || null
  if (input.stage !== undefined) payload.stage = input.stage
  if (input.owner_id !== undefined) payload.owner_id = input.owner_id
  if (input.next_followup_at !== undefined) payload.next_followup_at = input.next_followup_at
  if (input.next_action !== undefined) payload.next_action = input.next_action?.trim() || null
  if (input.outcome !== undefined) payload.outcome = input.outcome?.trim() || null
  if (input.proposal_url !== undefined) payload.proposal_url = input.proposal_url?.trim() || null
  if (input.proposal_version !== undefined) payload.proposal_version = input.proposal_version

  const { data, error } = await supabase
    .from('leads')
    .update(payload)
    .eq('id', id)
    .select(LEAD_COLUMNS)
    .single()

  if (error || !data) {
    throw new LeadsModuleError('UPDATE_FAILED', error?.message ?? 'Failed to update lead.')
  }

  return extractLeadRow(data, 'UPDATE_FAILED', 'Lead was not returned after update.')
}

export async function updateLeadStage(id: string, stage: DbLeadStage): Promise<LeadRecord> {
  return updateLead(id, { stage })
}

export async function updateLeadOwner(id: string, ownerId: string): Promise<LeadRecord> {
  return updateLead(id, { owner_id: ownerId })
}

export async function updateLeadFollowUp(
  id: string,
  nextFollowupAt: string | null,
  nextAction?: string | null,
): Promise<LeadRecord> {
  return updateLead(id, {
    next_followup_at: nextFollowupAt,
    next_action: nextAction,
  })
}

export async function updateLeadProposal(
  id: string,
  proposalUrl: string | null,
  proposalVersion: number,
): Promise<LeadRecord> {
  return updateLead(id, {
    proposal_url: proposalUrl,
    proposal_version: proposalVersion,
  })
}

export async function archiveLead(id: string): Promise<void> {
  const { error } = await supabase.rpc('archive_lead', {
    p_lead_id: id,
  })

  if (error) {
    throw new LeadsModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function restoreLead(id: string): Promise<void> {
  const { error } = await supabase.rpc('restore_lead', {
    p_lead_id: id,
  })

  if (error) {
    throw new LeadsModuleError('RESTORE_FAILED', error.message)
  }
}

export async function listArchivedLeads(): Promise<LeadRecord[]> {
  const { data, error } = await supabase.rpc('list_archived_leads')
  if (error) {
    throw new LeadsModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as LeadRecord[]
}
