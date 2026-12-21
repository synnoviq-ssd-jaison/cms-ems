import { useEffect, useMemo, useRef, useState } from 'react'
import type { CountryCode } from 'libphonenumber-js/max'
import { Check, ChevronDown, Search } from 'lucide-react'
import {
  DEFAULT_PHONE_COUNTRY,
  clampNationalDigits,
  filterPhoneCountries,
  getPhoneCountryOption,
  parseIncomingPhoneValue,
  validatePhoneNumber,
} from '@/lib/phone'
import { cn } from '@/lib/utils'

export interface PhoneInputProps {
  id?: string
  name?: string
  value?: string | null
  defaultCountry?: CountryCode
  onChange?: (value: string, meta: { country: CountryCode; valid: boolean; e164: string | null }) => void
  onBlur?: () => void
  onCountryChange?: (country: CountryCode) => void
  disabled?: boolean
  required?: boolean
  placeholder?: string
  className?: string
  invalid?: boolean
  'aria-describedby'?: string
  'aria-invalid'?: boolean | 'true' | 'false'
}

export function PhoneInput({
  id,
  name,
  value = '',
  defaultCountry = DEFAULT_PHONE_COUNTRY,
  onChange,
  onBlur,
  onCountryChange,
  disabled = false,
  required = false,
  placeholder,
  className,
  invalid,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: PhoneInputProps) {
  const initialParsed = useMemo(
    () => parseIncomingPhoneValue(value ?? '', defaultCountry),
    // Initialize country and national digits from the initial value only.
    // Subsequent prop updates are synced in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const [country, setCountry] = useState<CountryCode>(initialParsed.country)
  const [nationalDigits, setNationalDigits] = useState<string>(initialParsed.nationalDigits)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const numberInputRef = useRef<HTMLInputElement>(null)
  const lastEmittedRef = useRef<string | null>(null)

  const activeCountryOption = useMemo(() => getPhoneCountryOption(country), [country])
  const filteredCountries = useMemo(() => filterPhoneCountries(searchQuery), [searchQuery])

  // Sync external value changes (e.g. RHF reset() when opening an Edit modal).
  useEffect(() => {
    const incoming = value ?? ''
    if (lastEmittedRef.current === incoming) {
      return
    }
    const parsed = parseIncomingPhoneValue(incoming, incoming ? country : defaultCountry)
    setCountry(parsed.country)
    setNationalDigits(parsed.nationalDigits)
    lastEmittedRef.current = incoming
  }, [value, defaultCountry, country])

  // Close dropdown on outside click or Escape.
  useEffect(() => {
    if (!dropdownOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false)
        setSearchQuery('')
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
        setSearchQuery('')
        numberInputRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [dropdownOpen])

  useEffect(() => {
    if (dropdownOpen) {
      searchInputRef.current?.focus()
    }
  }, [dropdownOpen])

  const emitChange = (nextCountry: CountryCode, nextDigits: string) => {
    const option = getPhoneCountryOption(nextCountry)
    if (!nextDigits) {
      lastEmittedRef.current = ''
      onChange?.('', { country: nextCountry, valid: !required, e164: null })
      return
    }

    const validation = validatePhoneNumber(nextDigits, nextCountry, { required })
    const output = validation.valid && validation.e164
      ? validation.e164
      : `${option.dialCode}${nextDigits}`

    lastEmittedRef.current = output
    onChange?.(output, {
      country: nextCountry,
      valid: validation.valid,
      e164: validation.e164,
    })
  }

  const handleCountrySelect = (nextCountry: CountryCode) => {
    const clamped = clampNationalDigits(nationalDigits, nextCountry)
    setCountry(nextCountry)
    setNationalDigits(clamped)
    setDropdownOpen(false)
    setSearchQuery('')
    onCountryChange?.(nextCountry)
    emitChange(nextCountry, clamped)
    numberInputRef.current?.focus()
  }

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value
    if (raw.trim().startsWith('+') || raw.trim().startsWith('00')) {
      const parsed = parseIncomingPhoneValue(raw, country)
      setCountry(parsed.country)
      setNationalDigits(parsed.nationalDigits)
      if (parsed.country !== country) {
        onCountryChange?.(parsed.country)
      }
      emitChange(parsed.country, parsed.nationalDigits)
      return
    }

    const clamped = clampNationalDigits(raw, country)
    setNationalDigits(clamped)
    emitChange(country, clamped)
  }

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (!pasted) return
    event.preventDefault()

    const parsed = parseIncomingPhoneValue(pasted, country)
    setCountry(parsed.country)
    setNationalDigits(parsed.nationalDigits)
    if (parsed.country !== country) {
      onCountryChange?.(parsed.country)
    }
    emitChange(parsed.country, parsed.nationalDigits)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Allow navigation, editing, and clipboard shortcuts.
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      [
        'Backspace',
        'Delete',
        'Tab',
        'Enter',
        'Escape',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Home',
        'End',
      ].includes(event.key)
    ) {
      return
    }

    // Block non-digit characters (alphabetic and invalid symbols).
    if (!/^\d$/.test(event.key)) {
      event.preventDefault()
      return
    }

    // Prevent typing beyond the selected country's max national length when no selection replaces text.
    const inputEl = event.currentTarget
    const hasSelection = (inputEl.selectionEnd ?? 0) > (inputEl.selectionStart ?? 0)
    if (!hasSelection && nationalDigits.length >= activeCountryOption.maxNationalDigits) {
      event.preventDefault()
    }
  }

  const isInvalid =
    invalid === true || ariaInvalid === true || ariaInvalid === 'true'

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <div
        className={cn(
          'flex h-9 w-full items-center rounded-lg border border-input bg-background shadow-2xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40',
          isInvalid && 'border-destructive ring-3 ring-destructive/20',
          disabled && 'cursor-not-allowed bg-muted/50 opacity-60',
        )}
      >
        <button
          type="button"
          disabled={disabled}
          aria-label={`Select country code (current: ${activeCountryOption.name} ${activeCountryOption.dialCode})`}
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          onClick={() => setDropdownOpen((prev) => !prev)}
          className="flex h-full shrink-0 items-center gap-1.5 rounded-l-lg border-r border-input px-2.5 text-sm text-foreground outline-none hover:bg-muted/60 focus-visible:bg-muted/60 disabled:cursor-not-allowed"
        >
          <span aria-hidden="true" className="text-base leading-none">
            {activeCountryOption.flag}
          </span>
          <span className="font-mono text-xs font-medium text-muted-foreground">
            {activeCountryOption.dialCode}
          </span>
          <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </button>

        <input
          ref={numberInputRef}
          id={id}
          name={name}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={nationalDigits}
          disabled={disabled}
          required={required}
          maxLength={activeCountryOption.maxNationalDigits}
          placeholder={
            placeholder ??
            `Enter ${activeCountryOption.name} number`
          }
          aria-invalid={isInvalid ? 'true' : 'false'}
          aria-describedby={ariaDescribedBy}
          onChange={handleInputChange}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          onBlur={onBlur}
          className="h-full w-full min-w-0 rounded-r-lg bg-transparent px-3 py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
      </div>

      {dropdownOpen ? (
        <div
          role="listbox"
          aria-label="Country dialing codes"
          className="absolute left-0 top-full z-50 mt-1.5 w-full min-w-[260px] max-w-sm overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search country or code..."
              aria-label="Search country or dialing code"
              className="h-7 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <ul className="max-h-60 overflow-y-auto py-1">
            {filteredCountries.length === 0 ? (
              <li className="px-3 py-2 text-xs text-muted-foreground">
                No matching countries found.
              </li>
            ) : (
              filteredCountries.map((option) => {
                const isSelected = option.code === country
                return (
                  <li key={option.code} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => handleCountrySelect(option.code)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted',
                        isSelected && 'bg-muted/70 font-medium',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span aria-hidden="true" className="text-base leading-none">
                          {option.flag}
                        </span>
                        <span className="truncate">{option.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {option.dialCode}
                        </span>
                        {isSelected ? (
                          <Check aria-hidden="true" className="size-3.5 text-primary" />
                        ) : null}
                      </span>
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
