import { StatusBadge } from '@/components/shared/StatusBadge'
import type {
  AttendanceCalendarStatus,
  ShiftState,
} from '@/modules/attendance/types/attendance.types'
import {
  getCalendarStatusBadge,
  getShiftStateBadge,
} from '@/modules/attendance/utils/attendance.utils'

export interface ShiftStateBadgeProps {
  state: ShiftState
  className?: string
}

export function ShiftStateBadge({ state, className }: ShiftStateBadgeProps) {
  const { label, variant } = getShiftStateBadge(state)
  return <StatusBadge label={label} variant={variant} className={className} />
}

export interface CalendarStatusBadgeProps {
  status: AttendanceCalendarStatus
  className?: string
}

export function CalendarStatusBadge({ status, className }: CalendarStatusBadgeProps) {
  const { label, variant } = getCalendarStatusBadge(status)
  return <StatusBadge label={label} variant={variant} className={className} />
}
