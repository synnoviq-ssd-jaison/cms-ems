import { formatShortCode, type BusinessEntityPrefix } from '@/lib/business-codes'

export const ID_PREFIXES = {
  PROJECT: 'PRJ',
  CLIENT: 'CLT',
  EMPLOYEE: 'EMP',
  USER: 'USR',
  LEAD: 'LED',
  TASK: 'TSK',
  AUDIT: 'AUD',
  LEAVE: 'LVE',
  ATTENDANCE: 'ATT',
  INVOICE: 'INV',
  FINANCE: 'FIN',
  MILESTONE: 'MLS',
  TIME_LOG: 'TML',
  REF: 'REF',
} as const

const ALREADY_FORMATTED_CODE_RE = /^[A-Z]{2,4}-[A-Z0-9]{4,8}$/

/**
 * Formats any raw UUID into a deterministic, human-readable short code
 * (e.g. PRJ-7K4M9Q, EMP-2JLP8D) for UI display while keeping raw UUIDs
 * intact for database, routing, and API calls.
 */
export function formatId(
  rawId: string | null | undefined,
  prefix: BusinessEntityPrefix | string = 'REF',
  persistedShortCode?: string | null,
): string {
  const normalizedPrefix = (prefix.trim().toUpperCase() || 'REF') as BusinessEntityPrefix

  if (persistedShortCode && persistedShortCode.trim()) {
    return persistedShortCode.trim()
  }

  const trimmed = typeof rawId === 'string' ? rawId.trim() : ''
  if (!trimmed) {
    return `${normalizedPrefix}-000000`
  }

  if (ALREADY_FORMATTED_CODE_RE.test(trimmed)) {
    return trimmed
  }

  return formatShortCode(normalizedPrefix, trimmed)
}
