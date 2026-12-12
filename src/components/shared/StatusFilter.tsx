import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export interface FilterOption<T extends string = string> {
  label: string
  value: T
}

export interface StatusFilterProps<T extends string = string> {
  label: string
  value: T
  options: readonly FilterOption<T>[]
  onChange: (value: T) => void
  id?: string
  className?: string
}

export function StatusFilter<T extends string = string>({
  label,
  value,
  options,
  onChange,
  id,
  className,
}: StatusFilterProps<T>) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <label
        htmlFor={id}
        className="text-xs font-medium whitespace-nowrap text-muted-foreground"
      >
        {label}
      </label>
      <Select
        id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="min-w-36"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  )
}
