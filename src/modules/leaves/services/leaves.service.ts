import { supabase } from '@/lib/supabase'
import type {
  CreateLeavePayload,
  ReviewLeavePayload,
  ReviewStatus,
} from '@/modules/leaves/schemas/leaves.schemas'

export interface LeaveRecord {
  id: string
  short_code?: string | null
  user_id: string
  start_date: string
  end_date: string
  leave_type: string
  reason?: string | null
  document_url?: string | null
  paid_days?: number | null
  unpaid_days?: number | null
  payment_classification?: 'paid' | 'partially_paid' | 'unpaid' | null
  rejection_note?: string | null
  status: ReviewStatus
  approved_by: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface LeaveFilters {
  userId?: string
  status?: 'all' | ReviewStatus
  fromDate?: string
  toDate?: string
}

export class LeavesModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'LeavesModuleError'
    this.code = code
  }
}

const LEAVE_COLUMNS =
  'id, short_code, user_id, start_date, end_date, leave_type, reason, document_url, paid_days, unpaid_days, payment_classification, rejection_note, status, approved_by, deleted_at, created_at, updated_at'

export async function listLeaves(filters: LeaveFilters = {}): Promise<LeaveRecord[]> {
  let query = supabase
    .from('leaves')
    .select(LEAVE_COLUMNS)
    .is('deleted_at', null)
    .order('start_date', { ascending: false })

  if (filters.userId && filters.userId !== 'all') {
    query = query.eq('user_id', filters.userId)
  }
  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status)
  }
  if (filters.fromDate) {
    query = query.gte('end_date', filters.fromDate)
  }
  if (filters.toDate) {
    query = query.lte('start_date', filters.toDate)
  }

  const { data, error } = await query
  if (error) {
    throw new LeavesModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as LeaveRecord[]
}

export async function listMyLeaves(userId: string): Promise<LeaveRecord[]> {
  return listLeaves({ userId })
}

export async function getLeaveById(id: string): Promise<LeaveRecord> {
  const { data, error } = await supabase
    .from('leaves')
    .select(LEAVE_COLUMNS)
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) {
    throw new LeavesModuleError('NOT_FOUND', error?.message ?? 'Leave request not found.')
  }

  return data as LeaveRecord
}

export async function createLeaveRequest(
  userId: string,
  input: CreateLeavePayload,
): Promise<LeaveRecord> {
  const { data: overlapping, error: overlapError } = await supabase
    .from('leaves')
    .select('id')
    .eq('user_id', userId)
    .in('status', ['pending', 'approved'])
    .is('deleted_at', null)
    .lte('start_date', input.end_date)
    .gte('end_date', input.start_date)
    .limit(1)

  if (overlapError) {
    throw new LeavesModuleError('CHECK_FAILED', overlapError.message)
  }

  if (overlapping && overlapping.length > 0) {
    throw new LeavesModuleError(
      'OVERLAPPING_LEAVE',
      'You already have a pending or approved leave overlapping these dates.',
    )
  }

  const { data, error } = await supabase
    .from('leaves')
    .insert({
      user_id: userId,
      start_date: input.start_date,
      end_date: input.end_date,
      leave_type: input.leave_type.trim(),
    })
    .select(LEAVE_COLUMNS)
    .single()

  if (error || !data) {
    throw new LeavesModuleError('CREATE_FAILED', error?.message ?? 'Failed to submit leave request.')
  }

  return data as LeaveRecord
}

export async function reviewLeaveRequest(input: ReviewLeavePayload): Promise<void> {
  const { error } = await supabase.rpc('review_leave', {
    leave_id: input.leave_id,
    decision: input.decision,
  })

  if (error) {
    const lower = error.message.toLowerCase()
    if (lower.includes('permission') || lower.includes('unauthorized') || lower.includes('not allowed')) {
      throw new LeavesModuleError('UNAUTHORIZED', 'You are not authorized to review this leave.')
    }
    throw new LeavesModuleError('REVIEW_FAILED', error.message)
  }
}

export async function uploadLeaveDocument(
  userId: string,
  file: File,
): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storagePath = `${userId}/${Date.now()}-${safeName}`
  const { error } = await supabase.storage
    .from('leave-documents')
    .upload(storagePath, file, { upsert: false })

  if (error) {
    throw new LeavesModuleError('UPLOAD_FAILED', error.message)
  }

  return storagePath
}

export async function getLeaveDocumentSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('leave-documents')
    .createSignedUrl(path, 300)

  if (error || !data?.signedUrl) {
    throw new LeavesModuleError(
      'DOCUMENT_URL_FAILED',
      error?.message ?? 'Unable to generate document link.',
    )
  }

  return data.signedUrl
}

export async function submitLeaveWithPolicy(
  userId: string,
  input: CreateLeavePayload,
): Promise<LeaveRecord> {
  const { data: overlapping, error: overlapError } = await supabase
    .from('leaves')
    .select('id')
    .eq('user_id', userId)
    .in('status', ['pending', 'approved'])
    .is('deleted_at', null)
    .lte('start_date', input.end_date)
    .gte('end_date', input.start_date)
    .limit(1)

  if (overlapError) {
    throw new LeavesModuleError('CHECK_FAILED', overlapError.message)
  }

  if (overlapping && overlapping.length > 0) {
    throw new LeavesModuleError(
      'OVERLAPPING_LEAVE',
      'You already have a pending or approved leave overlapping these dates.',
    )
  }

  const { data, error } = await supabase.rpc('submit_leave_request', {
    p_start_date: input.start_date,
    p_end_date: input.end_date,
    p_leave_type: input.leave_type.trim(),
    p_reason: (input.reason ?? '').trim(),
    p_document_url: input.document_url?.trim() || null,
  })

  if (error || typeof data !== 'string') {
    throw new LeavesModuleError(
      'CREATE_FAILED',
      error?.message ?? 'Failed to submit leave request.',
    )
  }

  return getLeaveById(data)
}

export async function reviewLeaveWithPolicy(
  input: ReviewLeavePayload,
): Promise<LeaveRecord | null> {
  const { data, error } = await supabase.rpc('review_leave_with_policy', {
    p_leave_id: input.leave_id,
    p_decision: input.decision,
    p_note: input.note?.trim() || null,
  })

  if (error) {
    const lower = error.message.toLowerCase()
    if (lower.includes('permission') || lower.includes('unauthorized') || lower.includes('not allowed') || lower.includes('not authorized')) {
      throw new LeavesModuleError('UNAUTHORIZED', 'You are not authorized to review this leave.')
    }
    throw new LeavesModuleError('REVIEW_FAILED', error.message)
  }

  return (data as LeaveRecord | null) ?? null
}

export async function archiveLeaveRequest(id: string): Promise<void> {
  const { error } = await supabase
    .from('leaves')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    throw new LeavesModuleError('ARCHIVE_FAILED', error.message)
  }
}
