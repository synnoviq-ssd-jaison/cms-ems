import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface LoadingStateProps {
  label?: string
  rows?: number
  className?: string
}

export function LoadingState({
  label = 'Loading view...',
  rows = 3,
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('space-y-3 rounded-xl border border-border bg-card p-5', className)}
    >
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        <span>{label}</span>
      </div>
      <div className="space-y-2">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="h-9 w-full animate-pulse rounded-lg bg-muted/70"
          />
        ))}
      </div>
    </div>
  )
}
