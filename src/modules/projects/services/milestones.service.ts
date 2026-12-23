import { supabase } from '@/lib/supabase'
import { getCurrentAuthenticatedUser } from '@/modules/auth/services/auth.service'
import type {
  CreateMilestonePayload,
  DefectSeverity,
  QaSignoffPayload,
  UpdateMilestonePayload,
} from '@/modules/projects/schemas/projects.schemas'

export interface MilestoneRecord {
  id: string
  project_id: string
  title: string
  planned_date: string
  actual_date: string | null
  qa_checklist_json: unknown[]
  defect_severity: DefectSeverity | string
  test_evidence_url: string | null
  completed_deliverables: string | null
  handover_url: string | null
  client_accepted: boolean
  signoff_by: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export class MilestonesModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'MilestonesModuleError'
    this.code = code
  }
}

const MILESTONE_COLUMNS =
  'id, project_id, title, planned_date, actual_date, qa_checklist_json, defect_severity, test_evidence_url, completed_deliverables, handover_url, client_accepted, signoff_by, deleted_at, created_at, updated_at'

function extractMilestoneRow(
  data: unknown,
  code: string,
  fallbackMessage: string,
): MilestoneRecord {
  const row = Array.isArray(data) ? data[0] : data
  if (
    !row ||
    typeof row !== 'object' ||
    typeof (row as MilestoneRecord).id !== 'string'
  ) {
    throw new MilestonesModuleError(code, fallbackMessage)
  }
  return row as MilestoneRecord
}

export async function listProjectMilestones(projectId: string): Promise<MilestoneRecord[]> {
  const { data, error } = await supabase
    .from('milestones_qa')
    .select(MILESTONE_COLUMNS)
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .order('planned_date', { ascending: true })

  if (error) {
    throw new MilestonesModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as MilestoneRecord[]
}

export async function createMilestone(input: CreateMilestonePayload): Promise<MilestoneRecord> {
  const { data, error } = await supabase
    .from('milestones_qa')
    .insert({
      project_id: input.project_id,
      title: input.title.trim(),
      planned_date: input.planned_date,
      actual_date: input.actual_date ?? null,
      defect_severity: input.defect_severity ?? 'none',
      test_evidence_url: input.test_evidence_url?.trim() || null,
      completed_deliverables: input.completed_deliverables?.trim() || null,
      handover_url: input.handover_url?.trim() || null,
    })
    .select(MILESTONE_COLUMNS)
    .single()

  if (error || !data) {
    throw new MilestonesModuleError('CREATE_FAILED', error?.message ?? 'Failed to create milestone.')
  }

  return extractMilestoneRow(
    data,
    'CREATE_FAILED',
    'Milestone was not returned after creation.',
  )
}

export async function updateMilestone(
  id: string,
  input: UpdateMilestonePayload,
): Promise<MilestoneRecord> {
  const payload: Record<string, unknown> = {}
  if (input.title !== undefined) payload.title = input.title.trim()
  if (input.planned_date !== undefined) payload.planned_date = input.planned_date
  if (input.actual_date !== undefined) payload.actual_date = input.actual_date || null
  if (input.defect_severity !== undefined) payload.defect_severity = input.defect_severity
  if (input.test_evidence_url !== undefined) {
    payload.test_evidence_url = input.test_evidence_url?.trim() || null
  }
  if (input.completed_deliverables !== undefined) {
    payload.completed_deliverables = input.completed_deliverables?.trim() || null
  }
  if (input.handover_url !== undefined) {
    payload.handover_url = input.handover_url?.trim() || null
  }

  const { data, error } = await supabase
    .from('milestones_qa')
    .update(payload)
    .eq('id', id)
    .select(MILESTONE_COLUMNS)
    .single()

  if (error || !data) {
    throw new MilestonesModuleError('UPDATE_FAILED', error?.message ?? 'Failed to update milestone.')
  }

  return extractMilestoneRow(
    data,
    'UPDATE_FAILED',
    'Milestone was not returned after update.',
  )
}

export async function updateMilestoneQa(
  id: string,
  input: QaSignoffPayload,
): Promise<MilestoneRecord> {
  const authResult = await getCurrentAuthenticatedUser()

  const { data, error } = await supabase
    .from('milestones_qa')
    .update({
      defect_severity: input.defect_severity,
      test_evidence_url: input.test_evidence_url?.trim() || null,
      completed_deliverables: input.completed_deliverables?.trim() || null,
      handover_url: input.handover_url?.trim() || null,
      client_accepted: input.client_accepted,
      signoff_by: input.client_accepted ? authResult?.user?.id ?? null : null,
    })
    .eq('id', id)
    .select(MILESTONE_COLUMNS)
    .single()

  if (error || !data) {
    throw new MilestonesModuleError('QA_UPDATE_FAILED', error?.message ?? 'Failed to update QA status.')
  }

  return extractMilestoneRow(
    data,
    'QA_UPDATE_FAILED',
    'Milestone was not returned after QA update.',
  )
}

export async function archiveMilestone(id: string): Promise<void> {
  const { error } = await supabase
    .from('milestones_qa')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    throw new MilestonesModuleError('ARCHIVE_FAILED', error.message)
  }
}
