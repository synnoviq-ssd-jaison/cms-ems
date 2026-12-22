export type BusinessEntityPrefix =
  | 'CLT'
  | 'LED'
  | 'PRJ'
  | 'EMP'
  | 'USR'
  | 'TSK'
  | 'MLS'
  | 'LV'
  | 'LVE'
  | 'TML'
  | 'AUD'
  | 'ATT'
  | 'INV'
  | 'FIN'
  | 'REF'

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

/**
 * Generates a deterministic, human-readable 6-character short business identifier
 * from a UUID while preserving internal UUID primary keys for all backend operations.
 */
export function formatShortCode(
  prefix: BusinessEntityPrefix,
  id: string | null | undefined,
  persistedShortCode?: string | null,
): string {
  if (persistedShortCode && persistedShortCode.trim()) {
    return persistedShortCode.trim()
  }
  if (!id) {
    return `${prefix}-000000`
  }

  // Deterministic FNV-1a style 32-bit mixing over UUID characters for consistent UI display.
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < id.length; i += 1) {
    const c = id.charCodeAt(i)
    h1 ^= c
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= c + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }

  let suffix = ''
  let combined = ((h1 >>> 0) * 0x100000000) + (h2 >>> 0)
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[combined % 32]
    combined = Math.floor(combined / 32)
  }

  return `${prefix}-${suffix}`
}

export function matchesCodeOrText(
  query: string,
  prefix: BusinessEntityPrefix,
  id: string,
  persistedShortCode?: string | null,
): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const code = formatShortCode(prefix, id, persistedShortCode).toLowerCase()
  return code.includes(q) || id.toLowerCase().includes(q)
}
