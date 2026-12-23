import { describe, expect, it } from 'vitest'
import { formatShortCode, matchesCodeOrText } from '@/lib/business-codes'

describe('short business codes', () => {
  it('formats deterministic short business codes for all entity prefixes', () => {
    const id = '2b09c725-1395-4697-82c3-e2ef6ccd4d47'
    expect(formatShortCode('CLT', id)).toMatch(/^CLT-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('LED', id)).toMatch(/^LED-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('PRJ', id)).toMatch(/^PRJ-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('EMP', id)).toMatch(/^EMP-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('USR', id)).toMatch(/^USR-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('TSK', id)).toMatch(/^TSK-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('MLS', id)).toMatch(/^MLS-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('LV', id)).toMatch(/^LV-[2-9A-HJ-NP-Z]{6}$/)
    expect(formatShortCode('TML', id)).toMatch(/^TML-[2-9A-HJ-NP-Z]{6}$/)

    // Deterministic output for the same UUID
    expect(formatShortCode('PRJ', id)).toBe(formatShortCode('PRJ', id))
    // Different UUID produces different code
    expect(formatShortCode('PRJ', id)).not.toBe(
      formatShortCode('PRJ', '7a7f50ed-002a-4fdc-90f4-3dd53002f04a'),
    )
    // Uses persisted DB short_code when present
    expect(formatShortCode('PRJ', id, 'PRJ-CUSTOM1')).toBe('PRJ-CUSTOM1')
  })

  it('matches search queries by short business code or internal UUID', () => {
    const id = '2b09c725-1395-4697-82c3-e2ef6ccd4d47'
    const code = formatShortCode('TSK', id)
    expect(matchesCodeOrText(code.toLowerCase(), 'TSK', id)).toBe(true)
    expect(matchesCodeOrText('2b09c725', 'TSK', id)).toBe(true)
    expect(matchesCodeOrText('NONEXISTENT', 'TSK', id)).toBe(false)
  })
})
