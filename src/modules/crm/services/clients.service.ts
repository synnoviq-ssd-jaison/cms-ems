import { supabase } from '@/lib/supabase'
import { validatePhoneNumber } from '@/lib/phone'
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
  phone?: string | null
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
    contactPhone: row.phone ?? '',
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
    .select('id, short_code, company_name, country, primary_contact, email, phone, owner_id, deleted_at, created_at, updated_at')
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

  const normalizedPhoneResult = validatePhoneNumber(input.contactPhone, undefined, {
    required: false,
  })
  if (!normalizedPhoneResult.valid) {
    throw new ClientsModuleError(
      'INVALID_PHONE',
      normalizedPhoneResult.error ?? 'Enter a valid contact number.',
    )
  }

  const basePayload = {
    company_name: companyName,
    primary_contact: input.contactName.trim() || null,
    email: input.contactEmail.trim() || null,
    country: input.city.trim() || null,
    owner_id: authResult.user.id,
  }

  const insertPayload = normalizedPhoneResult.e164
    ? { ...basePayload, phone: normalizedPhoneResult.e164 }
    : basePayload

  const { data, error } = await supabase
    .from('clients')
    .insert(insertPayload as never)
    .select('id, short_code, company_name, country, primary_contact, email, phone, owner_id, deleted_at, created_at, updated_at')
    .single()

  if (error && normalizedPhoneResult.e164 && error.message.includes("'phone'")) {
    const fallback = await supabase
      .from('clients')
      .insert(basePayload)
      .select('id, short_code, company_name, country, primary_contact, email, phone, owner_id, deleted_at, created_at, updated_at')
      .single()

    if (fallback.error || !fallback.data) {
      throw new ClientsModuleError(
        'CREATE_FAILED',
        fallback.error?.message ?? 'Failed to create client.',
      )
    }

    return mapRowToClient({
      ...extractClientRow(
        fallback.data,
        'CREATE_FAILED',
        'Client was not returned after creation.',
      ),
      phone: normalizedPhoneResult.e164,
    })
  }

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

  const normalizedPhoneResult = validatePhoneNumber(input.contactPhone, undefined, {
    required: false,
  })
  if (!normalizedPhoneResult.valid) {
    throw new ClientsModuleError(
      'INVALID_PHONE',
      normalizedPhoneResult.error ?? 'Enter a valid contact number.',
    )
  }

  const basePayload = {
    company_name: companyName,
    primary_contact: input.contactName.trim() || null,
    email: input.contactEmail.trim() || null,
    country: input.city.trim() || null,
  }

  const updatePayload = normalizedPhoneResult.e164
    ? { ...basePayload, phone: normalizedPhoneResult.e164 }
    : basePayload

  const { data, error } = await supabase
    .from('clients')
    .update(updatePayload as never)
    .eq('id', id)
    .select('id, short_code, company_name, country, primary_contact, email, phone, owner_id, deleted_at, created_at, updated_at')
    .single()

  if (error && normalizedPhoneResult.e164 && error.message.includes("'phone'")) {
    const fallback = await supabase
      .from('clients')
      .update(basePayload)
      .eq('id', id)
      .select('id, short_code, company_name, country, primary_contact, email, phone, owner_id, deleted_at, created_at, updated_at')
      .single()

    if (fallback.error || !fallback.data) {
      throw new ClientsModuleError(
        'UPDATE_FAILED',
        fallback.error?.message ?? 'Failed to update client.',
      )
    }

    return mapRowToClient({
      ...extractClientRow(
        fallback.data,
        'UPDATE_FAILED',
        'Client was not returned after update.',
      ),
      phone: normalizedPhoneResult.e164,
    })
  }

  if (error || !data) {
    throw new ClientsModuleError('UPDATE_FAILED', error?.message ?? 'Failed to update client.')
  }

  return mapRowToClient(
    extractClientRow(data, 'UPDATE_FAILED', 'Client was not returned after update.'),
  )
}

export async function archiveClient(id: string): Promise<void> {
  const { error } = await supabase.rpc('archive_client', {
    p_client_id: id,
  })

  if (error) {
    throw new ClientsModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function restoreClient(id: string): Promise<void> {
  const { error } = await supabase.rpc('restore_client', {
    p_client_id: id,
  })

  if (error) {
    throw new ClientsModuleError('RESTORE_FAILED', error.message)
  }
}

export async function listArchivedClients(): Promise<Client[]> {
  const { data, error } = await supabase.rpc('list_archived_clients')
  if (error) {
    throw new ClientsModuleError('FETCH_FAILED', error.message)
  }
  return ((data ?? []) as ClientRow[]).map(mapRowToClient)
}
