import { describe, expect, it } from 'vitest'
import {
  MAX_ATTACHMENT_BYTES,
  buildAttachmentStoragePath,
  formatAttachmentSize,
  validateAttachmentFile,
  validateExternalAttachmentUrl,
} from '@/lib/attachments'

describe('attachments validation & helpers', () => {
  it('validates allowed file extensions and 10 MB size limit', () => {
    expect(
      validateAttachmentFile({ name: 'proposal.pdf', size: 1024, type: 'application/pdf' }),
    ).toEqual({ ok: true })
    expect(
      validateAttachmentFile({ name: 'sheet.xlsx', size: 50_000, type: '' }),
    ).toEqual({ ok: true })
    expect(
      validateAttachmentFile({ name: 'archive.zip', size: 2048, type: 'application/zip' }),
    ).toEqual({ ok: true })

    const empty = validateAttachmentFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' })
    expect(empty.ok).toBe(false)

    const oversized = validateAttachmentFile({
      name: 'huge.pdf',
      size: MAX_ATTACHMENT_BYTES + 1,
      type: 'application/pdf',
    })
    expect(oversized.ok).toBe(false)

    const badType = validateAttachmentFile({
      name: 'malware.exe',
      size: 1024,
      type: 'application/x-msdownload',
    })
    expect(badType.ok).toBe(false)
  })

  it('allows http/https URLs and rejects javascript: or invalid schemes', () => {
    expect(validateExternalAttachmentUrl('https://drive.google.com/file/d/123')).toMatchObject({
      ok: true,
      hostname: 'drive.google.com',
    })
    expect(validateExternalAttachmentUrl('http://localhost:8788/report')).toMatchObject({
      ok: true,
    })
    expect(validateExternalAttachmentUrl('javascript:alert(1)').ok).toBe(false)
    expect(validateExternalAttachmentUrl('data:text/html,hi').ok).toBe(false)
    expect(validateExternalAttachmentUrl('not-a-url').ok).toBe(false)
  })

  it('formats sizes and builds scoped storage paths cleanly', () => {
    expect(formatAttachmentSize(512)).toBe('512 B')
    expect(formatAttachmentSize(2048)).toBe('2.0 KB')
    expect(formatAttachmentSize(2 * 1024 * 1024)).toBe('2.0 MB')

    const path = buildAttachmentStoragePath('user-1', 'task_submission', 'task-9', 'my report (1).pdf')
    expect(path).toMatch(/^user-1\/task_submission\/task-9\/.+-my_report__1_\.pdf$/)
  })
})
