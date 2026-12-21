import {
  getCountryCallingCode,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from 'libphonenumber-js/max'

export const DEFAULT_SERVER_PHONE_COUNTRY: CountryCode = 'IN'

export interface ServerPhoneValidationResult {
  valid: boolean
  e164: string | null
  error: string | null
}

/**
 * Server-side international phone validation and E.164 normalization for BFF endpoints.
 * Intentionally never logs phone numbers or PII.
 */
export function validateAndNormalizeServerPhone(
  rawValue: unknown,
  options: { required?: boolean; defaultCountry?: CountryCode } = {},
): ServerPhoneValidationResult {
  const required = options.required ?? false
  const defaultCountry = options.defaultCountry ?? DEFAULT_SERVER_PHONE_COUNTRY

  if (rawValue === null || rawValue === undefined || rawValue === '') {
    if (required) {
      return { valid: false, e164: null, error: 'Phone number is required.' }
    }
    return { valid: true, e164: null, error: null }
  }

  if (typeof rawValue !== 'string') {
    return { valid: false, e164: null, error: 'Phone number must be a string.' }
  }

  const trimmed = rawValue.trim()
  if (!trimmed) {
    if (required) {
      return { valid: false, e164: null, error: 'Phone number is required.' }
    }
    return { valid: true, e164: null, error: null }
  }

  if (/[A-Za-z]/.test(trimmed)) {
    return { valid: false, e164: null, error: 'Phone number must contain digits only.' }
  }

  const normalized = trimmed.startsWith('00') ? `+${trimmed.slice(2)}` : trimmed
  const hasPlus = normalized.startsWith('+')
  const detected = hasPlus ? parsePhoneNumberFromString(normalized) : undefined
  const effectiveCountry: CountryCode =
    detected?.country &&
    detected.countryCallingCode !== getCountryCallingCode(defaultCountry)
      ? detected.country
      : defaultCountry

  const lengthError = validatePhoneNumberLength(
    normalized,
    hasPlus ? undefined : effectiveCountry,
  )
  if (lengthError === 'TOO_SHORT') {
    return { valid: false, e164: null, error: 'Phone number is too short for the selected country.' }
  }
  if (lengthError === 'TOO_LONG') {
    return { valid: false, e164: null, error: 'Phone number is too long for the selected country.' }
  }
  if (lengthError === 'INVALID_COUNTRY') {
    return { valid: false, e164: null, error: 'Invalid country dialing code.' }
  }
  if (lengthError === 'NOT_A_NUMBER') {
    return { valid: false, e164: null, error: 'Enter a valid phone number.' }
  }

  const parsed = hasPlus
    ? parsePhoneNumberFromString(normalized)
    : parsePhoneNumberFromString(normalized, effectiveCountry)

  if (!parsed || !parsed.isValid()) {
    return { valid: false, e164: null, error: 'Enter a valid phone number.' }
  }

  return {
    valid: true,
    e164: parsed.number,
    error: null,
  }
}
