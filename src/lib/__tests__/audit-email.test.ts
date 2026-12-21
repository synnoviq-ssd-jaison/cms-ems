import { afterEach, describe, expect, it, vi } from 'vitest'
import { emitAuditEvent } from '@/lib/audit-email'

describe('emitAuditEvent', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends POST /api/audit/send with valid module and payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'log-1' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await emitAuditEvent({
      module: 'LEAVE',
      eventType: 'LEAVE_APPROVED',
      subjectContext: 'LV-001',
      payload: { leave_id: 'l-1', decision: 'approved' },
    })

    expect(result).toEqual({ ok: true, status: 200 })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/audit/send',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))
    expect(body).toEqual({
      module: 'LEAVE',
      eventType: 'LEAVE_APPROVED',
      subjectContext: 'LV-001',
      payload: { leave_id: 'l-1', decision: 'approved' },
      employeeEmail: null,
    })
  })

  it('never throws when fetch rejects or returns an error status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')))
    await expect(
      emitAuditEvent({
        module: 'SYSTEM_AUDIT',
        eventType: 'CLIENT_RESTORED',
        subjectContext: 'CLT-001',
      }),
    ).resolves.toEqual({ ok: false })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Error', { status: 500 })))
    await expect(
      emitAuditEvent({
        module: 'FINANCE',
        eventType: 'COMMERCIAL_REVIEWED',
        subjectContext: 'SUB-001',
      }),
    ).resolves.toEqual({ ok: false, status: 500 })
  })
})
