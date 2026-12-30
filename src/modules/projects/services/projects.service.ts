import { supabase } from '@/lib/supabase'
import type {
  ProjectStatus,
  UpdateProjectPayload,
} from '@/modules/projects/schemas/projects.schemas'

export interface ProjectRecord {
  id: string
  short_code?: string | null
  project_code: string
  client_id: string
  lead_id: string | null
  name: string
  scope_summary: string | null
  deliverables: string | null
  agreement_reference: string | null
  lead_owner_id: string
  allocation_type?: 'department' | 'team' | 'employee' | null
  allocated_department?: string | null
  allocated_team_id?: string | null
  allocated_user_id?: string | null
  start_date: string | null
  target_end: string | null
  end_date?: string | null
  deadline?: string | null
  status: ProjectStatus | string
  drive_folder_url: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface ProjectFilters {
  search?: string
  status?: 'all' | ProjectStatus
}

export class ProjectsModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ProjectsModuleError'
    this.code = code
  }
}

function extractProjectRow(
  data: unknown,
  code: string,
  fallbackMessage: string,
): ProjectRecord {
  const row = Array.isArray(data) ? data[0] : data
  if (
    !row ||
    typeof row !== 'object' ||
    typeof (row as ProjectRecord).id !== 'string'
  ) {
    throw new ProjectsModuleError(code, fallbackMessage)
  }
  return row as ProjectRecord
}

const PROJECT_COLUMNS =
  'id, short_code, project_code, client_id, lead_id, name, scope_summary, deliverables, agreement_reference, lead_owner_id, allocation_type, allocated_department, allocated_team_id, allocated_user_id, start_date, target_end, end_date, deadline, status, drive_folder_url, deleted_at, created_at, updated_at'

function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

export async function listProjects(filters: ProjectFilters = {}): Promise<ProjectRecord[]> {
  let query = supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status)
  }

  const trimmedSearch = filters.search?.trim()
  if (trimmedSearch) {
    const escaped = escapeIlikePattern(trimmedSearch)
    query = query.or(
      `name.ilike.%${escaped}%,project_code.ilike.%${escaped}%`,
    )
  }

  const { data, error } = await query
  if (error) {
    throw new ProjectsModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as ProjectRecord[]
}

export async function getProjectById(id: string): Promise<ProjectRecord> {
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) {
    const rawMsg = error?.message ?? ''
    const isMissing =
      error?.code === 'PGRST116' ||
      rawMsg.includes('Cannot coerce the result to a single JSON object')
    throw new ProjectsModuleError(
      'NOT_FOUND',
      isMissing
        ? 'Project not found or may have been archived.'
        : rawMsg || 'Project not found.',
    )
  }

  return extractProjectRow(data, 'NOT_FOUND', 'Project not found.')
}

export async function updateProject(
  id: string,
  input: Partial<UpdateProjectPayload>,
): Promise<ProjectRecord> {
  const payload: Record<string, unknown> = {}
  if (input.name !== undefined) payload.name = input.name.trim()
  if (input.scope_summary !== undefined) payload.scope_summary = input.scope_summary?.trim() || null
  if (input.deliverables !== undefined) payload.deliverables = input.deliverables?.trim() || null
  if (input.agreement_reference !== undefined) {
    payload.agreement_reference = input.agreement_reference?.trim() || null
  }
  if (input.lead_owner_id !== undefined) payload.lead_owner_id = input.lead_owner_id
  if (input.start_date !== undefined) payload.start_date = input.start_date || null
  if (input.target_end !== undefined) payload.target_end = input.target_end || null
  if (input.status !== undefined) payload.status = input.status
  if (input.drive_folder_url !== undefined) {
    payload.drive_folder_url = input.drive_folder_url?.trim() || null
  }

  const { data, error } = await supabase
    .from('projects')
    .update(payload)
    .eq('id', id)
    .select(PROJECT_COLUMNS)
    .single()

  if (error || !data) {
    throw new ProjectsModuleError('UPDATE_FAILED', error?.message ?? 'Failed to update project.')
  }

  return extractProjectRow(data, 'UPDATE_FAILED', 'Project was not returned after update.')
}

export async function updateProjectStatus(
  id: string,
  status: ProjectStatus,
): Promise<ProjectRecord> {
  return updateProject(id, { status })
}

export async function archiveProject(id: string): Promise<void> {
  const { error } = await supabase.rpc('archive_project', {
    p_project_id: id,
  })

  if (error) {
    throw new ProjectsModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function restoreProject(id: string): Promise<void> {
  const { error } = await supabase.rpc('restore_project', {
    p_project_id: id,
  })

  if (error) {
    throw new ProjectsModuleError('RESTORE_FAILED', error.message)
  }
}

export async function listArchivedProjects(): Promise<ProjectRecord[]> {
  const { data, error } = await supabase.rpc('list_archived_projects')
  if (error) {
    throw new ProjectsModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as ProjectRecord[]
}
