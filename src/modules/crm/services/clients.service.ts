import { supabase } from '@/lib/supabase'
import type { Client, ClientStatus, CreateClientInput } from '@/modules/crm/types/crm.types'

export interface ClientFilters {
  search?: string
  status?: 'All' | ClientStatus
  includeArchived?: boolean
}

interface ClientRow {
  id: string
  company_name: string
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
  industry: string | null
  account_owner: string | null
  status: ClientStatus | null
  city: string | null
  notes: string | null
  deleted_at?: string | null
  created_at: string
}

function mapRowToClient(row: ClientRow): Client {
  return {
    id: row.id,
    companyName: row.company_name,
    contactName: row.contact_name ?? '',
    contactEmail: row.contact_email ?? '',
    contactPhone: row.contact_phone ?? '',
    industry: row.industry ?? '',
    accountOwner: row.account_owner ?? '',
    status: row.status ?? 'Active',
    activeProjectsCount: 0,
    city: row.city ?? '',
    notes: row.notes ?? '',
    createdAt: row.created_at,
  }
}

export class ClientsModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ClientsModuleError'
    this.code = code
  }
}

export async function listClients(filters: ClientFilters = {}): Promise<Client[]> {
  let query = supabase
    .from('clients')
    .select('*')
    .order('company_name', { ascending: true })

  if (!filters.includeArchived) {
    query = query.is('deleted_at', null)
  }

  if (filters.status && filters.status !== 'All') {
    query = query.eq('status', filters.status)
  }

  const trimmedSearch = filters.search?.trim()
  if (trimmedSearch) {
    query = query.ilike('company_name', `%${trimmedSearch}%`)
  }

  const { data, error } = await query
  if (error) {
    throw new ClientsModuleError('FETCH_FAILED', error.message)
  }

  return ((data ?? []) as ClientRow[]).map(mapRowToClient)
}

export async function createClient(input: CreateClientInput): Promise<Client> {
  const companyName = input.companyName.trim()

  const { data: existing, error: dupError } = await supabase
    .from('clients')
    .select('id')
    .ilike('company_name', companyName)
    .is('deleted_at', null)
    .maybeSingle()

  if (dupError) {
    throw new ClientsModuleError('CHECK_FAILED', dupError.message)
  }

  if (existing) {
    throw new ClientsModuleError(
      'DUPLICATE_COMPANY',
      `A client named "${companyName}" already exists.`,
    )
  }

  const { data, error } = await supabase
    .from('clients')
    .insert({
      company_name: companyName,
      contact_name: input.contactName.trim(),
      contact_email: input.contactEmail.trim(),
      contact_phone: input.contactPhone.trim(),
      industry: input.industry.trim(),
      status: input.status,
      notes: input.notes.trim(),
    })
    .select('*')
    .single()

  if (error || !data) {
    throw new ClientsModuleError('CREATE_FAILED', error?.message ?? 'Failed to create client.')
  }

  return mapRowToClient(data as ClientRow)
}

export async function updateClient(id: string, input: CreateClientInput): Promise<Client> {
  const companyName = input.companyName.trim()

  const { data: existing, error: dupError } = await supabase
    .from('clients')
    .select('id')
    .ilike('company_name', companyName)
    .neq('id', id)
    .is('deleted_at', null)
    .maybeSingle()

  if (dupError) {
    throw new ClientsModuleError('CHECK_FAILED', dupError.message)
  }

  if (existing) {
    throw new ClientsModuleError(
      'DUPLICATE_COMPANY',
      `Another client named "${companyName}" already exists.`,
    )
  }

  const { data, error } = await supabase
    .from('clients')
    .update({
      company_name: companyName,
      contact_name: input.contactName.trim(),
      contact_email: input.contactEmail.trim(),
      contact_phone: input.contactPhone.trim(),
      industry: input.industry.trim(),
      status: input.status,
      notes: input.notes.trim(),
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error || !data) {
    throw new ClientsModuleError('UPDATE_FAILED', error?.message ?? 'Failed to update client.')
  }

  return mapRowToClient(data as ClientRow)
}

export async function archiveClient(id: string): Promise<void> {
  const { error } = await supabase
    .from('clients')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    throw new ClientsModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function restoreClient(id: string): Promise<void> {
  const { error } = await supabase
    .from('clients')
    .update({ deleted_at: null })
    .eq('id', id)

  if (error) {
    throw new ClientsModuleError('RESTORE_FAILED', error.message)
  }
}
