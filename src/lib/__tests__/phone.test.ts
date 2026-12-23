import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PHONE_COUNTRY,
  clampNationalDigits,
  countryCodeToFlag,
  filterPhoneCountries,
  getMaxNationalDigits,
  getPhoneCountryOptions,
  optionalPhoneSchema,
  parseIncomingPhoneValue,
  requiredPhoneSchema,
  sanitizePhoneDigits,
  validatePhoneNumber,
} from '@/lib/phone'
import { validateAndNormalizeServerPhone } from '../../../functions/_shared/phone'

describe('international phone metadata & validation', () => {
  it('defaults to India (+91) and includes searchable country metadata with flags', () => {
    expect(DEFAULT_PHONE_COUNTRY).toBe('IN')
    const options = getPhoneCountryOptions()
    expect(options.length).toBeGreaterThan(200)
    expect(options[0].code).toBe('IN')
    expect(options[0].dialCode).toBe('+91')
    expect(options[0].flag).toBe(countryCodeToFlag('IN'))

    expect(filterPhoneCountries('+91').some((c) => c.code === 'IN')).toBe(true)
    expect(filterPhoneCountries('united states').some((c) => c.code === 'US')).toBe(true)
    expect(filterPhoneCountries('canada').some((c) => c.code === 'CA')).toBe(true)
  })

  it('validates Indian phone numbers and normalizes to E.164', () => {
    expect(validatePhoneNumber('9876543210', 'IN', { required: true })).toEqual({
      valid: true,
      e164: '+919876543210',
      country: 'IN',
      error: null,
    })

    expect(validatePhoneNumber('+91 98765 43210', 'IN')).toMatchObject({
      valid: true,
      e164: '+919876543210',
      country: 'IN',
    })

    // Too short
    expect(validatePhoneNumber('98765', 'IN')).toMatchObject({
      valid: false,
      e164: null,
    })
    // Too long (exceeds metadata max length)
    expect(validatePhoneNumber('987654321012345', 'IN')).toMatchObject({
      valid: false,
      e164: null,
    })
    // Invalid Indian numbering plan number
    expect(validatePhoneNumber('0000000000', 'IN')).toMatchObject({
      valid: false,
      e164: null,
    })
  })

  it('validates international phone numbers (US, GB, AU, AE) and rejects invalid ones', () => {
    expect(validatePhoneNumber('+14155552671', 'US')).toMatchObject({
      valid: true,
      e164: '+14155552671',
      country: 'US',
    })
    expect(validatePhoneNumber('4155552671', 'US')).toMatchObject({
      valid: true,
      e164: '+14155552671',
    })
    expect(validatePhoneNumber('+447400123456', 'GB')).toMatchObject({
      valid: true,
      e164: '+447400123456',
      country: 'GB',
    })
    expect(validatePhoneNumber('+61412345678', 'AU')).toMatchObject({
      valid: true,
      e164: '+61412345678',
      country: 'AU',
    })
    expect(validatePhoneNumber('+971501234567', 'AE')).toMatchObject({
      valid: true,
      e164: '+971501234567',
      country: 'AE',
    })
    expect(validatePhoneNumber('12345', 'US')).toMatchObject({ valid: false })
    expect(validatePhoneNumber('+4412345', 'GB')).toMatchObject({ valid: false })
  })

  it('handles countries with multiple valid lengths using metadata (Germany DE)', () => {
    const deLengths = getPhoneCountryOptions().find((o) => o.code === 'DE')?.possibleLengths ?? []
    expect(deLengths.length).toBeGreaterThan(1)
    expect(getMaxNationalDigits('DE')).toBe(deLengths[deLengths.length - 1])

    // Shorter German landline vs longer mobile number
    expect(validatePhoneNumber('+4930123456', 'DE')).toMatchObject({
      valid: true,
      e164: '+4930123456',
    })
    expect(validatePhoneNumber('+4915123456789', 'DE')).toMatchObject({
      valid: true,
      e164: '+4915123456789',
    })
  })

  it('handles shared dialing code (+1) correctly for US and Canada', () => {
    // Valid US number pasted while US is selected keeps US
    expect(parseIncomingPhoneValue('+14155552671', 'US')).toEqual({
      country: 'US',
      nationalDigits: '4155552671',
    })
    // Valid Canadian number pasted while CA is selected keeps CA
    expect(parseIncomingPhoneValue('+14165550199', 'CA')).toEqual({
      country: 'CA',
      nationalDigits: '4165550199',
    })
  })

  it('rejects alphabetic characters and clamps digits to country max length', () => {
    expect(sanitizePhoneDigits('98765-abc (3210)')).toBe('987653210')
    expect(clampNationalDigits('98765432109999999', 'IN').length).toBe(getMaxNationalDigits('IN'))
    expect(clampNationalDigits('415555267199', 'US')).toBe('4155552671')
    expect(validatePhoneNumber('98765abc10', 'IN')).toMatchObject({
      valid: false,
      error: 'Phone number must contain digits only.',
    })
  })

  it('supports pasting international numbers with + or 00 prefixes and legacy local values', () => {
    expect(parseIncomingPhoneValue('00447400123456', 'IN')).toEqual({
      country: 'GB',
      nationalDigits: '7400123456',
    })
    expect(parseIncomingPhoneValue('+91 (98765) 43210', 'US')).toEqual({
      country: 'IN',
      nationalDigits: '9876543210',
    })
    // Legacy local value without '+' retains fallback country
    expect(parseIncomingPhoneValue('9876543210', 'IN')).toEqual({
      country: 'IN',
      nationalDigits: '9876543210',
    })
  })

  it('preserves optional vs mandatory behavior in Zod schemas', () => {
    const optionalSchema = optionalPhoneSchema('IN')
    const requiredSchema = requiredPhoneSchema('IN')

    expect(optionalSchema.safeParse('')).toEqual({ success: true, data: '' })
    expect(optionalSchema.safeParse('9876543210')).toEqual({
      success: true,
      data: '+919876543210',
    })
    expect(optionalSchema.safeParse('12345').success).toBe(false)

    expect(requiredSchema.safeParse('').success).toBe(false)
    expect(requiredSchema.safeParse('9876543210')).toEqual({
      success: true,
      data: '+919876543210',
    })
  })

  it('matches server-side validation and E.164 normalization', () => {
    expect(validateAndNormalizeServerPhone('', { required: false })).toEqual({
      valid: true,
      e164: null,
      error: null,
    })
    expect(validateAndNormalizeServerPhone('', { required: true }).valid).toBe(false)
    expect(validateAndNormalizeServerPhone('9876543210', { required: true })).toEqual({
      valid: true,
      e164: '+919876543210',
      error: null,
    })
    expect(validateAndNormalizeServerPhone('+14155552671')).toEqual({
      valid: true,
      e164: '+14155552671',
      error: null,
    })
    expect(validateAndNormalizeServerPhone('98765abc10').valid).toBe(false)
    expect(validateAndNormalizeServerPhone('12345').valid).toBe(false)
  })
})
