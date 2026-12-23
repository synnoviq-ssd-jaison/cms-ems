import { describe, expect, it } from 'vitest'
import { formatId, ID_PREFIXES } from '@/utils/formatId'

describe('formatId', () => {
  it('deterministically hashes UUIDs into readable prefixed codes without ambiguous 0/O/1/I chars', () => {
    const uuid = '935b45c0-1d92-4447-9445-cf8b3e111222'
    const first = formatId(uuid, ID_PREFIXES.LEAD)
    const second = formatId(uuid, ID_PREFIXES.LEAD)

    expect(first).toBe(second)
    expect(first).toMatch(/^LED-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/)
    expect(formatId(uuid, ID_PREFIXES.PROJECT)).toMatch(/^PRJ-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/)
    expect(formatId(uuid, ID_PREFIXES.AUDIT)).toMatch(/^AUD-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/)
    expect(formatId(uuid, ID_PREFIXES.LEAVE)).toMatch(/^LVE-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/)
    expect(formatId(uuid, ID_PREFIXES.FINANCE)).toMatch(/^FIN-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/)
  })

  it('preserves persisted short codes and already-formatted codes', () => {
    expect(formatId('uuid-123', ID_PREFIXES.CLIENT, 'CLT-9X2K')).toBe('CLT-9X2K')
    expect(formatId('PRJ-7K4M9Q', ID_PREFIXES.PROJECT)).toBe('PRJ-7K4M9Q')
  })

  it('handles empty or nullish IDs safely', () => {
    expect(formatId(null, ID_PREFIXES.TASK)).toBe('TSK-000000')
    expect(formatId('', 'aud')).toBe('AUD-000000')
    expect(formatId(undefined)).toBe('REF-000000')
  })
})
