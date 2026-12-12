import { Badge, type BadgeVariant } from '@/components/ui/badge'

const STATUS_VARIANTS: Record<string, BadgeVariant> = {
  // Client statuses
  Active: 'success',
  Onboarding: 'info',
  Inactive: 'muted',
  'At Risk': 'warning',
  // Lead stages
  New: 'info',
  Contacted: 'secondary',
  Qualified: 'info',
  Proposal: 'warning',
  Won: 'success',
  Lost: 'destructive',
  // Lead statuses
  Open: 'info',
  'Follow-up Due': 'warning',
  'On Hold': 'muted',
  Closed: 'secondary',
  // Operational priorities / blockers
  High: 'destructive',
  Medium: 'warning',
  Low: 'muted',
  // Employee statuses
  Available: 'success',
  Busy: 'warning',
  'On Leave': 'muted',
}

export interface StatusBadgeProps {
  label: string
  variant?: BadgeVariant
  className?: string
}

export function StatusBadge({ label, variant, className }: StatusBadgeProps) {
  const resolvedVariant = variant ?? STATUS_VARIANTS[label] ?? 'outline'
  return (
    <Badge variant={resolvedVariant} className={className}>
      {label}
    </Badge>
  )
}
