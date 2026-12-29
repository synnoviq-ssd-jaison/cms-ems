import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from 'react'
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Link2,
  Loader2,
  Paperclip,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/modules/auth'
import {
  ATTACHMENT_ACCEPT_ATTR,
  ATTACHMENT_CHANGE_EVENT,
  attachExternalUrl,
  formatAttachmentSize,
  getAttachmentSignedUrl,
  listEntityAttachments,
  removeEntityAttachment,
  uploadAndAttachFile,
  validateAttachmentFile,
  validateExternalAttachmentUrl,
  type AttachmentEntityType,
  type DraftAttachment,
  type EntityAttachmentRecord,
} from '@/lib/attachments'

export interface AttachmentUploaderProps {
  entityType?: AttachmentEntityType
  entityId?: string | null
  drafts?: readonly DraftAttachment[]
  onDraftsChange?: (next: DraftAttachment[]) => void
  readOnly?: boolean
  title?: string
  compact?: boolean
  hideWhenEmpty?: boolean
}

function getHostnameLabel(url: string | null | undefined): string {
  if (!url) return 'Link'
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'Link'
  }
}

export function AttachmentUploader({
  entityType,
  entityId,
  drafts,
  onDraftsChange,
  readOnly = false,
  title = 'Attachments & Links',
  compact = false,
  hideWhenEmpty = false,
}: AttachmentUploaderProps) {
  const { user } = useAuth()
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const isDraftMode = Boolean(onDraftsChange) && !entityId
  const [liveItems, setLiveItems] = useState<EntityAttachmentRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkLabel, setLinkLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)

  const loadLiveAttachments = useCallback(async () => {
    if (!entityType || !entityId) {
      setLiveItems([])
      return
    }
    setLoading(true)
    setError(null)
    try {
      const rows = await listEntityAttachments(entityType, entityId)
      setLiveItems(rows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attachments.')
    } finally {
      setLoading(false)
    }
  }, [entityType, entityId])

  useEffect(() => {
    if (!isDraftMode) {
      void loadLiveAttachments()
    }
  }, [isDraftMode, loadLiveAttachments])

  useEffect(() => {
    if (isDraftMode || typeof window === 'undefined') return
    const handleChanged = (event: Event) => {
      const detail = (
        event as CustomEvent<{ entityType?: AttachmentEntityType; entityId?: string }>
      ).detail
      if (
        !detail?.entityType ||
        (detail.entityType === entityType && detail.entityId === entityId)
      ) {
        void loadLiveAttachments()
      }
    }
    window.addEventListener(ATTACHMENT_CHANGE_EVENT, handleChanged)
    return () => window.removeEventListener(ATTACHMENT_CHANGE_EVENT, handleChanged)
  }, [isDraftMode, entityType, entityId, loadLiveAttachments])

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList)
    if (files.length === 0) return
    setError(null)

    for (const file of files) {
      const check = validateAttachmentFile(file)
      if (!check.ok) {
        setError(check.message)
        return
      }
    }

    if (isDraftMode && onDraftsChange) {
      const nextDrafts: DraftAttachment[] = [
        ...(drafts ?? []),
        ...files.map((file) => ({
          localId:
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          kind: 'file' as const,
          file,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileSizeBytes: file.size,
        })),
      ]
      onDraftsChange(nextDrafts)
      return
    }

    if (!entityType || !entityId || !user?.id) {
      setError('Save the record or sign in before uploading files.')
      return
    }

    setBusy(true)
    try {
      for (const file of files) {
        await uploadAndAttachFile({
          entityType,
          entityId,
          file,
          userId: user.id,
        })
      }
      await loadLiveAttachments()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload file.')
    } finally {
      setBusy(false)
    }
  }

  const handleAddLink = async () => {
    setError(null)
    const validation = validateExternalAttachmentUrl(linkUrl)
    if (!validation.ok) {
      setError(validation.message)
      return
    }

    const displayLabel = linkLabel.trim() || validation.hostname

    if (isDraftMode && onDraftsChange) {
      onDraftsChange([
        ...(drafts ?? []),
        {
          localId:
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          kind: 'url',
          fileName: displayLabel,
          externalUrl: validation.url,
        },
      ])
      setLinkUrl('')
      setLinkLabel('')
      return
    }

    if (!entityType || !entityId || !user?.id) {
      setError('Sign in before adding a link.')
      return
    }

    setBusy(true)
    try {
      await attachExternalUrl({
        entityType,
        entityId,
        url: validation.url,
        label: displayLabel,
        userId: user.id,
      })
      setLinkUrl('')
      setLinkLabel('')
      await loadLiveAttachments()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add URL attachment.')
    } finally {
      setBusy(false)
    }
  }

  const handleRemoveDraft = (localId: string) => {
    if (!onDraftsChange) return
    onDraftsChange((drafts ?? []).filter((d) => d.localId !== localId))
  }

  const handleRemoveLive = async (item: EntityAttachmentRecord) => {
    setError(null)
    setBusy(true)
    try {
      await removeEntityAttachment(item)
      setLiveItems((prev) => prev.filter((row) => row.id !== item.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove attachment.')
    } finally {
      setBusy(false)
    }
  }

  const handleOpenLiveFile = async (item: EntityAttachmentRecord) => {
    if (!item.storage_path) return
    setOpeningId(item.id)
    setError(null)
    try {
      const signedUrl = await getAttachmentSignedUrl(item.storage_path)
      window.open(signedUrl, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open file.')
    } finally {
      setOpeningId(null)
    }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (readOnly || busy) return
    if (event.dataTransfer?.files?.length) {
      void handleFiles(event.dataTransfer.files)
    }
  }

  const itemsCount = isDraftMode ? (drafts?.length ?? 0) : liveItems.length

  if (readOnly && hideWhenEmpty && !loading && !error && itemsCount === 0) {
    return null
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Paperclip aria-hidden="true" className="size-3.5 text-muted-foreground" />
          <span>{title}</span>
          {itemsCount > 0 ? (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground tabular-nums">
              {itemsCount}
            </span>
          ) : null}
        </div>
        {busy || loading ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-3 animate-spin" />
            <span>{busy ? 'Uploading...' : 'Loading...'}</span>
          </span>
        ) : null}
      </div>

      {!readOnly ? (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            className={`flex flex-col items-center justify-center rounded-md border border-dashed text-center transition-colors ${
              compact ? 'gap-1.5 px-3 py-2.5' : 'gap-2 px-4 py-3.5'
            } ${
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-border bg-background hover:border-muted-foreground/50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
              <UploadCloud aria-hidden="true" className="size-4 text-muted-foreground" />
              <span>Drag &amp; drop files here, or</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 px-2.5 text-xs"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <FolderOpen aria-hidden="true" className="size-3.5" />
                <span>Upload from Folder</span>
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, CSV, PNG/JPG/WEBP, ZIP • Max 10 MB
            </p>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              multiple
              accept={ATTACHMENT_ACCEPT_ATTR}
              className="sr-only"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleFiles(e.target.files)
                  e.target.value = ''
                }
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_10rem_auto]">
            <Input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="Paste external URL (Drive, Figma, Docs, Loom...)"
              className="h-8 text-xs"
              disabled={busy}
            />
            <Input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Label (optional)"
              className="h-8 text-xs"
              disabled={busy}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-8 gap-1 px-3 text-xs"
              disabled={busy || !linkUrl.trim()}
              onClick={() => void handleAddLink()}
            >
              <Link2 aria-hidden="true" className="size-3.5" />
              <span>Add Link</span>
            </Button>
          </div>
        </>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {isDraftMode ? (
        drafts && drafts.length > 0 ? (
          <ul className="space-y-1.5">
            {drafts.map((draft) => (
              <li
                key={draft.localId}
                className="flex items-center justify-between gap-2 rounded border border-border bg-background px-2.5 py-1.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {draft.kind === 'file' ? (
                    <FileText aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate font-medium text-foreground">{draft.fileName}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {draft.kind === 'file'
                      ? formatAttachmentSize(draft.fileSizeBytes)
                      : getHostnameLabel(draft.externalUrl)}
                  </span>
                </div>
                {!readOnly ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${draft.fileName}`}
                    onClick={() => handleRemoveDraft(draft.localId)}
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null
      ) : liveItems.length > 0 ? (
        <ul className="space-y-1.5">
          {liveItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 rounded border border-border bg-background px-2.5 py-1.5 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                {item.kind === 'file' ? (
                  <FileText aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="truncate font-medium text-foreground" title={item.file_name}>
                  {item.file_name}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {item.kind === 'file'
                    ? formatAttachmentSize(item.file_size_bytes)
                    : getHostnameLabel(item.external_url)}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {item.kind === 'url' && item.external_url ? (
                  <a
                    href={item.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium text-primary hover:bg-muted"
                  >
                    <ExternalLink aria-hidden="true" className="size-3" />
                    <span>Open</span>
                  </a>
                ) : item.storage_path ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-1 px-2 text-[11px] text-primary"
                    disabled={openingId === item.id}
                    onClick={() => void handleOpenLiveFile(item)}
                  >
                    <ExternalLink aria-hidden="true" className="size-3" />
                    <span>{openingId === item.id ? 'Opening...' : 'Open'}</span>
                  </Button>
                ) : null}
                {!readOnly ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${item.file_name}`}
                    disabled={busy}
                    onClick={() => void handleRemoveLive(item)}
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : readOnly && !loading ? (
        <p className="text-xs text-muted-foreground">No attachments added.</p>
      ) : null}
    </div>
  )
}
