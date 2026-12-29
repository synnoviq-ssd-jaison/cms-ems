import { supabase } from '@/lib/supabase'
import type {
  CommercialStatus,
  CommercialSubmissionType,
  CreateCommercialSubmissionPayload,
  ReviewCommercialPayload,
} from '@/modules/finance/schemas/commercial-submissions.schemas'

export interface CommercialSubmissionRecord {
  id: string
  submitter_id: string
  title: string
  submission_type?: CommercialSubmissionType | null
  requested_amount?: number | null
  status: CommercialStatus
  saved_at: string
  project_id: string | null
  evidence_url: string | null
  verified_amount: number | null
  reviewed_by: string | null
  reviewed_at: string | null
  decision_note: string | null
  updated_at: string
}

export class CommercialSubmissionsError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'CommercialSubmissionsError'
    this.code = code
  }
}

const SUBMISSION_COLUMNS =
  'id, submitter_id, title, submission_type, requested_amount, status, saved_at, project_id, evidence_url, verified_amount, reviewed_by, reviewed_at, decision_note, updated_at'

export async function listMyCommercialSubmissions(
  userId: string,
): Promise<CommercialSubmissionRecord[]> {
  const { data, error } = await supabase
    .from('commercial_submissions')
    .select(SUBMISSION_COLUMNS)
    .eq('submitter_id', userId)
    .order('saved_at', { ascending: false })

  if (error) {
    throw new CommercialSubmissionsError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as CommercialSubmissionRecord[]
}

export async function getCommercialSubmissionById(
  id: string,
): Promise<CommercialSubmissionRecord> {
  const { data, error } = await supabase
    .from('commercial_submissions')
    .select(SUBMISSION_COLUMNS)
    .eq('id', id)
    .single()

  if (error || !data) {
    throw new CommercialSubmissionsError('NOT_FOUND', error?.message ?? 'Submission not found.')
  }
  return data as CommercialSubmissionRecord
}

export async function createCommercialSubmission(
  userId: string,
  input: CreateCommercialSubmissionPayload,
): Promise<CommercialSubmissionRecord> {
  const { data, error } = await supabase
    .from('commercial_submissions')
    .insert({
      submitter_id: userId,
      title: input.title.trim(),
      submission_type: input.submission_type ?? 'proposal',
      requested_amount: input.requested_amount ?? null,
      project_id: input.project_id ?? null,
      evidence_url: input.evidence_url?.trim() || null,
    })
    .select(SUBMISSION_COLUMNS)
    .single()

  if (error || !data) {
    throw new CommercialSubmissionsError(
      'CREATE_FAILED',
      error?.message ?? 'Failed to create submission.',
    )
  }
  return data as CommercialSubmissionRecord
}

export async function listDirectorSubmissions(): Promise<CommercialSubmissionRecord[]> {
  const { data, error } = await supabase.rpc('director_submissions')

  if (error) {
    throw new CommercialSubmissionsError('RPC_FAILED', error.message)
  }
  return (data ?? []) as CommercialSubmissionRecord[]
}

export async function reviewCommercialSubmission(
  input: ReviewCommercialPayload,
): Promise<void> {
  const { error } = await supabase.rpc('review_commercial', {
    submission: input.submission,
    decision: input.decision,
    amount: input.amount,
    project: input.project ?? null,
    note: input.note ?? '',
  })

  if (error) {
    const lower = error.message.toLowerCase()
    if (lower.includes('permission') || lower.includes('unauthorized') || lower.includes('not allowed')) {
      throw new CommercialSubmissionsError('UNAUTHORIZED', 'Only Directors can review submissions.')
    }
    throw new CommercialSubmissionsError('REVIEW_FAILED', error.message)
  }
}
