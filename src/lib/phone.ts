import {
  Metadata,
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from 'libphonenumber-js/max'
import { z } from 'zod'

export const DEFAULT_PHONE_COUNTRY: CountryCode = 'IN'

export interface PhoneCountryOption {
  code: CountryCode
  name: string
  callingCode: string
  dialCode: string
  flag: string
  maxNationalDigits: number
  possibleLengths: number[]
}

export interface PhoneValidationResult {
  valid: boolean
  e164: string | null
  country: CountryCode
  error: string | null
}

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null

export function countryCodeToFlag(country: CountryCode): string {
  const upper = country.toUpperCase()
  if (upper.length !== 2) return ''
  const first = 0x1f1e6 + upper.charCodeAt(0) - 65
  const second = 0x1f1e6 + upper.charCodeAt(1) - 65
  return String.fromCodePoint(first, second)
}

export function getCountryName(country: CountryCode): string {
  try {
    return regionDisplayNames?.of(country) ?? country
  } catch {
    return country
  }
}

export function getCountryPossibleLengths(country: CountryCode): number[] {
  try {
    const metadata = new Metadata()
    metadata.selectNumberingPlan(country)
    const numberingPlan = metadata.numberingPlan as
      | { possibleLengths?: () => number[] }
      | undefined
    const lengths = numberingPlan?.possibleLengths?.()
    if (Array.isArray(lengths) && lengths.length > 0) {
      return [...new Set(lengths)].sort((a, b) => a - b)
    }
  } catch {
    // Fallback below if numbering plan metadata is unavailable.
  }
  return []
}

export function getMaxNationalDigits(country: CountryCode): number {
  const lengths = getCountryPossibleLengths(country)
  if (lengths.length > 0) {
    return lengths[lengths.length - 1]
  }
  return 15
}

let cachedCountries: PhoneCountryOption[] | null = null

export function getPhoneCountryOptions(): PhoneCountryOption[] {
  if (cachedCountries) return cachedCountries

  cachedCountries = getCountries()
    .map((code) => {
      const callingCode = getCountryCallingCode(code)
      const possibleLengths = getCountryPossibleLengths(code)
      return {
        code,
        name: getCountryName(code),
        callingCode,
        dialCode: `+${callingCode}`,
        flag: countryCodeToFlag(code),
        maxNationalDigits:
          possibleLengths.length > 0 ? possibleLengths[possibleLengths.length - 1] : 15,
        possibleLengths,
      }
    })
    .sort((a, b) => {
      if (a.code === DEFAULT_PHONE_COUNTRY) return -1
      if (b.code === DEFAULT_PHONE_COUNTRY) return 1
      return a.name.localeCompare(b.name)
    })

  return cachedCountries
}

export function getPhoneCountryOption(country: CountryCode): PhoneCountryOption {
  const options = getPhoneCountryOptions()
  return (
    options.find((opt) => opt.code === country) ??
    options.find((opt) => opt.code === DEFAULT_PHONE_COUNTRY)!
  )
}

export function filterPhoneCountries(query: string): PhoneCountryOption[] {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return getPhoneCountryOptions()
  const numericQuery = normalized.replace(/^\+/, '')

  return getPhoneCountryOptions().filter((opt) => {
    return (
      opt.name.toLowerCase().includes(normalized) ||
      opt.code.toLowerCase().includes(normalized) ||
      opt.dialCode.includes(normalized) ||
      (numericQuery.length > 0 && opt.callingCode.includes(numericQuery))
    )
  })
}

/**
 * Keeps only ASCII digits (0-9), rejecting alphabetic characters and invalid symbols.
 */
export function sanitizePhoneDigits(value: string): string {
  return value.replace(/\D+/g, '')
}

/**
 * Enforces the selected country's maximum supported national digit length.
 */
export function clampNationalDigits(value: string, country: CountryCode): string {
  const digits = sanitizePhoneDigits(value)
  const maxLen = getMaxNationalDigits(country)
  return digits.slice(0, maxLen)
}

/**
 * Parses an existing or pasted phone string into a detected country and clamped national digits.
 * Handles international prefixes (+ or 00) and shared calling codes (e.g. +1 US/CA).
 */
export function parseIncomingPhoneValue(
  raw: string,
  fallbackCountry: CountryCode = DEFAULT_PHONE_COUNTRY,
): { country: CountryCode; nationalDigits: string } {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { country: fallbackCountry, nationalDigits: '' }
  }

  const normalizedIntl = trimmed.startsWith('00')
    ? `+${trimmed.slice(2)}`
    : trimmed

  if (normalizedIntl.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(normalizedIntl)
    if (parsed) {
      const callingCode = parsed.countryCallingCode
      const fallbackCallingCode = getCountryCallingCode(fallbackCountry)
      // Preserve user's selected country when it shares the same calling code
      // (e.g. +1 US vs CA) and the number is valid/possible for it.
      const resolvedCountry =
        callingCode === fallbackCallingCode &&
        (isValidPhoneNumber(normalizedIntl, fallbackCountry) || !parsed.country)
          ? fallbackCountry
          : (parsed.country ?? fallbackCountry)

      return {
        country: resolvedCountry,
        nationalDigits: clampNationalDigits(parsed.nationalNumber, resolvedCountry),
      }
    }

    // Partial international number while pasting/typing: match longest calling code prefix.
    const digitsOnly = sanitizePhoneDigits(normalizedIntl)
    const fallbackCallingCode = getCountryCallingCode(fallbackCountry)
    if (digitsOnly.startsWith(fallbackCallingCode)) {
      return {
        country: fallbackCountry,
        nationalDigits: clampNationalDigits(
          digitsOnly.slice(fallbackCallingCode.length),
          fallbackCountry,
        ),
      }
    }

    const matching = getPhoneCountryOptions()
      .filter((opt) => digitsOnly.startsWith(opt.callingCode))
      .sort((a, b) => b.callingCode.length - a.callingCode.length)[0]

    if (matching) {
      return {
        country: matching.code,
        nationalDigits: clampNationalDigits(
          digitsOnly.slice(matching.callingCode.length),
          matching.code,
        ),
      }
    }

    return {
      country: fallbackCountry,
      nationalDigits: clampNationalDigits(digitsOnly, fallbackCountry),
    }
  }

  // Legacy/local number without '+' prefix.
  return {
    country: fallbackCountry,
    nationalDigits: clampNationalDigits(trimmed, fallbackCountry),
  }
}

/**
 * Validates a phone number against the selected country's numbering plan metadata
 * (or auto-detects country if value starts with '+' or '00') and returns E.164 when valid.
 */
export function validatePhoneNumber(
  rawValue: string | null | undefined,
  country: CountryCode = DEFAULT_PHONE_COUNTRY,
  options: { required?: boolean } = {},
): PhoneValidationResult {
  const required = options.required ?? false
  const trimmed = (rawValue ?? '').trim()

  if (!trimmed) {
    if (required) {
      return {
        valid: false,
        e164: null,
        country,
        error: 'Phone number is required.',
      }
    }
    return {
      valid: true,
      e164: null,
      country,
      error: null,
    }
  }

  // Reject alphabetic characters explicitly (allow formatting punctuation +, -, (), spaces).
  if (/[A-Za-z]/.test(trimmed)) {
    return {
      valid: false,
      e164: null,
      country,
      error: 'Phone number must contain digits only.',
    }
  }

  const normalizedInput = trimmed.startsWith('00')
    ? `+${trimmed.slice(2)}`
    : trimmed

  const hasPlus = normalizedInput.startsWith('+')
  const detectedParsed = hasPlus
    ? parsePhoneNumberFromString(normalizedInput)
    : undefined

  const effectiveCountry: CountryCode =
    detectedParsed?.country &&
    detectedParsed.countryCallingCode !== getCountryCallingCode(country)
      ? detectedParsed.country
      : country

  const countryName = getCountryName(effectiveCountry)
  const dialCode = `+${getCountryCallingCode(effectiveCountry)}`

  const lengthCheck = validatePhoneNumberLength(
    normalizedInput,
    hasPlus ? undefined : effectiveCountry,
  )

  if (lengthCheck === 'TOO_SHORT') {
    return {
      valid: false,
      e164: null,
      country: effectiveCountry,
      error: `Phone number is too short for ${countryName} (${dialCode}).`,
    }
  }
  if (lengthCheck === 'TOO_LONG') {
    return {
      valid: false,
      e164: null,
      country: effectiveCountry,
      error: `Phone number is too long for ${countryName} (${dialCode}).`,
    }
  }
  if (lengthCheck === 'INVALID_COUNTRY') {
    return {
      valid: false,
      e164: null,
      country: effectiveCountry,
      error: 'Invalid country dialing code.',
    }
  }
  if (lengthCheck === 'NOT_A_NUMBER') {
    return {
      valid: false,
      e164: null,
      country: effectiveCountry,
      error: 'Enter a valid phone number.',
    }
  }

  const parsed = hasPlus
    ? parsePhoneNumberFromString(normalizedInput)
    : parsePhoneNumberFromString(normalizedInput, effectiveCountry)

  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      e164: null,
      country: effectiveCountry,
      error: `Enter a valid phone number for ${countryName} (${dialCode}).`,
    }
  }

  return {
    valid: true,
    e164: parsed.number,
    country: parsed.country ?? effectiveCountry,
    error: null,
  }
}

export function normalizeToE164(
  rawValue: string | null | undefined,
  country: CountryCode = DEFAULT_PHONE_COUNTRY,
): string | null {
  const result = validatePhoneNumber(rawValue, country, { required: false })
  return result.valid ? result.e164 : null
}

/**
 * Zod helper for optional international phone numbers normalized to E.164 (or empty string/null).
 */
export function optionalPhoneSchema(defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY) {
  return z
    .string()
    .trim()
    .optional()
    .default('')
    .superRefine((value, ctx) => {
      if (!value) return
      const result = validatePhoneNumber(value, defaultCountry, { required: false })
      if (!result.valid) {
        ctx.addIssue({
          code: 'custom',
          message: result.error ?? 'Enter a valid phone number.',
        })
      }
    })
    .transform((value) => {
      if (!value) return ''
      return validatePhoneNumber(value, defaultCountry, { required: false }).e164 ?? ''
    })
}

/**
 * Zod helper for mandatory international phone numbers normalized to E.164.
 */
export function requiredPhoneSchema(defaultCountry: CountryCode = DEFAULT_PHONE_COUNTRY) {
  return z
    .string()
    .trim()
    .min(1, 'Phone number is required.')
    .superRefine((value, ctx) => {
      const result = validatePhoneNumber(value, defaultCountry, { required: true })
      if (!result.valid) {
        ctx.addIssue({
          code: 'custom',
          message: result.error ?? 'Enter a valid phone number.',
        })
      }
    })
    .transform((value) => {
      return validatePhoneNumber(value, defaultCountry, { required: true }).e164 ?? value
    })
}
