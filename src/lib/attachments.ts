import { supabase } from '@/lib/supabase'

export const ATTACHMENT_BUCKET = 'cms-attachments'
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024 // 10 MB

export type AttachmentEntityType =
  | 'lead'
  | 'proposal'
  | 'project'
  | 'task'
  | 'task_submission'
  | 'proposal_submission'
  | 'client'

export type AttachmentKind = 'file' | 'url'

export const ALLOWED_ATTACHMENT_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'txt',
  'csv',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'zip',
] as const

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed',
] as const

export const ATTACHMENT_ACCEPT_ATTR =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp,.zip'

export interface EntityAttachmentRecord {
  id: string
  entity_type: AttachmentEntityType
  entity_id: string
  kind: AttachmentKind
  file_name: string
  mime_type: string | null
  file_size_bytes: number | null
  storage_path: string | null
  external_url: string | null
  uploaded_by: string
  created_at: string
}

export type DraftAttachment =
  | {
      localId: string
      kind: 'file'
      file: File
      fileName: string
      mimeType: string
      fileSizeBytes: number
    }
  | {
      localId: string
      kind: 'url'
      fileName: string
      externalUrl: string
    }

export function validateAttachmentFile(file: {
  name: string
  size: number
  type?: string
}): { ok: true } | { ok: false; message: string } {
  if (!file.name.trim()) {
    return { ok: false, message: 'File name is required.' }
  }
  if (file.size <= 0) {
    return { ok: false, message: `${file.name} is empty.` }
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      message: `${file.name} exceeds the 10 MB limit.`,
    }
  }

  const ext = file.name.split('.').pop()?.trim().toLowerCase() ?? ''
  const mime = (file.type ?? '').trim().toLowerCase()
  const extAllowed = ALLOWED_ATTACHMENT_EXTENSIONS.includes(
    ext as (typeof ALLOWED_ATTACHMENT_EXTENSIONS)[number],
  )
  const mimeAllowed =
    mime.length > 0 &&
    ALLOWED_ATTACHMENT_MIME_TYPES.includes(
      mime as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number],
    )

  if (!extAllowed && !mimeAllowed) {
    return {
      ok: false,
      message: `Unsupported file type for "${file.name}". Allowed: PDF, Office docs, TXT, CSV, PNG, JPG, WEBP, ZIP.`,
    }
  }

  return { ok: true }
}

export function validateExternalAttachmentUrl(
  rawUrl: string,
): { ok: true; url: string; hostname: string } | { ok: false; message: string } {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return { ok: false, message: 'Enter a valid http:// or https:// URL.' }
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, message: 'Enter a valid http:// or https:// URL.' }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, message: 'Only http:// and https:// links are allowed.' }
  }

  return {
    ok: true,
    url: parsed.toString(),
    hostname: parsed.hostname.replace(/^www\./, ''),
  }
}

export function formatAttachmentSize(bytes: number | null | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return ''
  }
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function buildAttachmentStoragePath(
  userId: string,
  entityType: AttachmentEntityType,
  entityId: string,
  fileName: string,
): string {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return `${userId}/${entityType}/${entityId}/${suffix}-${safeName}`
}

const ATTACHMENT_COLUMNS =
  'id, entity_type, entity_id, kind, file_name, mime_type, file_size_bytes, storage_path, external_url, uploaded_by, created_at'

export async function listEntityAttachments(
  entityType: AttachmentEntityType,
  entityId: string,
): Promise<EntityAttachmentRecord[]> {
  if (!entityId) return []

  const { data, error } = await supabase
    .from('entity_attachments')
    .select(ATTACHMENT_COLUMNS)
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []) as EntityAttachmentRecord[]
}

export const ATTACHMENT_CHANGE_EVENT = 'cms:attachments-changed'

function notifyAttachmentsChanged(
  entityType?: AttachmentEntityType,
  entityId?: string,
): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent(ATTACHMENT_CHANGE_EVENT, {
      detail: { entityType, entityId },
    }),
  )
}

export async function uploadAndAttachFile(params: {
  entityType: AttachmentEntityType
  entityId: string
  file: File
  userId: string
}): Promise<EntityAttachmentRecord> {
  const validation = validateAttachmentFile(params.file)
  if (!validation.ok) {
    throw new Error(validation.message)
  }

  const storagePath = buildAttachmentStoragePath(
    params.userId,
    params.entityType,
    params.entityId,
    params.file.name,
  )

  const { error: uploadError } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .upload(storagePath, params.file, {
      upsert: false,
      contentType: params.file.type || undefined,
    })

  if (uploadError) {
    throw new Error(uploadError.message)
  }

  const { data, error: insertError } = await supabase
    .from('entity_attachments')
    .insert({
      entity_type: params.entityType,
      entity_id: params.entityId,
      kind: 'file',
      file_name: params.file.name,
      mime_type: params.file.type || null,
      file_size_bytes: params.file.size,
      storage_path: storagePath,
      external_url: null,
      uploaded_by: params.userId,
    })
    .select(ATTACHMENT_COLUMNS)
    .single()

  if (insertError || !data) {
    await supabase.storage.from(ATTACHMENT_BUCKET).remove([storagePath]).catch(() => undefined)
    throw new Error(insertError?.message ?? 'Failed to save attachment record.')
  }

  notifyAttachmentsChanged(params.entityType, params.entityId)
  return data as EntityAttachmentRecord
}

export async function attachExternalUrl(params: {
  entityType: AttachmentEntityType
  entityId: string
  url: string
  label?: string
  userId: string
}): Promise<EntityAttachmentRecord> {
  const validation = validateExternalAttachmentUrl(params.url)
  if (!validation.ok) {
    throw new Error(validation.message)
  }

  const fileName = params.label?.trim() || validation.hostname || validation.url

  const { data, error } = await supabase
    .from('entity_attachments')
    .insert({
      entity_type: params.entityType,
      entity_id: params.entityId,
      kind: 'url',
      file_name: fileName,
      mime_type: null,
      file_size_bytes: null,
      storage_path: null,
      external_url: validation.url,
      uploaded_by: params.userId,
    })
    .select(ATTACHMENT_COLUMNS)
    .single()

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to attach URL.')
  }

  notifyAttachmentsChanged(params.entityType, params.entityId)
  return data as EntityAttachmentRecord
}

export async function commitDraftAttachments(params: {
  entityType: AttachmentEntityType
  entityId: string
  drafts: readonly DraftAttachment[]
  userId: string
}): Promise<EntityAttachmentRecord[]> {
  const saved: EntityAttachmentRecord[] = []
  for (const draft of params.drafts) {
    if (draft.kind === 'file') {
      saved.push(
        await uploadAndAttachFile({
          entityType: params.entityType,
          entityId: params.entityId,
          file: draft.file,
          userId: params.userId,
        }),
      )
    } else {
      saved.push(
        await attachExternalUrl({
          entityType: params.entityType,
          entityId: params.entityId,
          url: draft.externalUrl,
          label: draft.fileName,
          userId: params.userId,
        }),
      )
    }
  }
  return saved
}

export async function removeEntityAttachment(
  attachment: Pick<EntityAttachmentRecord, 'id' | 'kind' | 'storage_path'>,
): Promise<void> {
  const { error } = await supabase
    .from('entity_attachments')
    .delete()
    .eq('id', attachment.id)

  if (error) {
    throw new Error(error.message)
  }

  if (attachment.kind === 'file' && attachment.storage_path) {
    await supabase.storage
      .from(ATTACHMENT_BUCKET)
      .remove([attachment.storage_path])
      .catch(() => undefined)
  }
}

export async function getAttachmentSignedUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrl(storagePath, 300)

  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? 'Unable to generate download link.')
  }

  return data.signedUrl
}
