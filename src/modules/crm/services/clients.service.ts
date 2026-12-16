import { supabase } from '@/lib/supabase'
import { getCurrentAuthenticatedUser } from '@/modules/auth/services/auth.service'
import type { Client, ClientStatus, CreateClientInput } from '@/modules/crm/types/crm.types'

export interface ClientFilters {
  search?: string
  status?: 'All' | ClientStatus
  includeArchived?: boolean
}

interface ClientRow {
  id: string
  company_name: string
  country: string | null
  primary_contact: string | null
  email: string | null
  owner_id: string
  deleted_at?: string | null
  created_at: string
  updated_at?: string
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

function mapRowToClient(row: ClientRow): Client {
  const isArchived = Boolean(row.deleted_at)
  return {
    id: row.id,
    companyName: row.company_name,
    contactName: row.primary_contact ?? '',
    contactEmail: row.email ?? '',
    accountOwner: row.owner_id,
    status: isArchived ? 'Archived' : 'Active',
    isArchived,
    archivedAt: row.deleted_at ?? undefined,
    city: row.country ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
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

function extractClientRow(
  data: unknown,
  code: string,
  fallbackMessage: string,
): ClientRow {
  const row = Array.isArray(data) ? data[0] : data
  if (
    !row ||
    typeof row !== 'object' ||
    typeof (row as ClientRow).id !== 'string' ||
    typeof (row as ClientRow).company_name !== 'string'
  ) {
    throw new ClientsModuleError(code, fallbackMessage)
  }
  return row as ClientRow
}

export async function listClients(filters: ClientFilters = {}): Promise<Client[]> {
  let query = supabase
    .from('clients')
    .select('id, company_name, country, primary_contact, email, owner_id, deleted_at, created_at, updated_at')
    .order('company_name', { ascending: true })

  const includeArchived =
    Boolean(filters.includeArchived) || filters.status === 'Archived' || filters.status === 'All'

  if (!includeArchived) {
    query = query.is('deleted_at', null)
  } else if (filters.status === 'Archived') {
    query = query.not('deleted_at', 'is', null)
  }

  const trimmedSearch = filters.search?.trim()
  if (trimmedSearch) {
    query = query.ilike('company_name', `%${escapeIlikePattern(trimmedSearch)}%`)
  }

  const { data, error } = await query
  if (error) {
    throw new ClientsModuleError('FETCH_FAILED', error.message)
  }

  return ((data ?? []) as ClientRow[]).map(mapRowToClient)
}

export async function createClient(input: CreateClientInput): Promise<Client> {
  const companyName = input.companyName.trim()

  const authResult = await getCurrentAuthenticatedUser()
  if (!authResult?.user) {
    throw new ClientsModuleError('UNAUTHORIZED', 'You must be signed in to create a client.')
  }

  const { data: existing, error: dupError } = await supabase
    .from('clients')
    .select('id')
    .ilike('company_name', escapeIlikePattern(companyName))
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
      primary_contact: input.contactName.trim() || null,
      email: input.contactEmail.trim() || null,
      country: input.city.trim() || null,
      owner_id: authResult.user.id,
    })
    .select('id, company_name, country, primary_contact, email, owner_id, deleted_at, created_at, updated_at')
    .single()

  if (error || !data) {
    throw new ClientsModuleError('CREATE_FAILED', error?.message ?? 'Failed to create client.')
  }

  return mapRowToClient(
    extractClientRow(data, 'CREATE_FAILED', 'Client was not returned after creation.'),
  )
}

export async function updateClient(id: string, input: CreateClientInput): Promise<Client> {
  const companyName = input.companyName.trim()

  const { data: existing, error: dupError } = await supabase
    .from('clients')
    .select('id')
    .ilike('company_name', escapeIlikePattern(companyName))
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
      primary_contact: input.contactName.trim() || null,
      email: input.contactEmail.trim() || null,
      country: input.city.trim() || null,
    })
    .eq('id', id)
    .select('id, company_name, country, primary_contact, email, owner_id, deleted_at, created_at, updated_at')
    .single()

  if (error || !data) {
    throw new ClientsModuleError('UPDATE_FAILED', error?.message ?? 'Failed to update client.')
  }

  return mapRowToClient(
    extractClientRow(data, 'UPDATE_FAILED', 'Client was not returned after update.'),
  )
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
