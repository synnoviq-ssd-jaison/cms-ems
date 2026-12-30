import { useMemo } from 'react'
import {
  Archive,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gauge,
  History,
  Mail,
  User,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatId, ID_PREFIXES } from '@/utils/formatId'
import { formatUserRoleLabel } from '@/lib/user-attribution'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useLeave } from '@/modules/leaves/hooks/useLeaves'
import type { LeaveRecord } from '@/modules/leaves/services/leaves.service'
import {
  calculateLeaveDays,
  formatKolkataBusinessDate,
  formatLeaveStatusLabel,
  formatLeaveTypeLabel,
  getLeaveStatusBadgeVariant,
} from '@/modules/leaves/utils/leave-helpers'
import { useEmployeeCapacity } from '@/modules/users/hooks/useEmployeeDirectory'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import { getCapacityWindow } from '@/modules/users/utils/employee-directory'
import { getAvailabilityBadge } from '@/modules/users/utils/employee-profile'

export interface LeaveDetailsDrawerContentProps {
  leave: LeaveRecord
  employee: EmployeeRecord | undefined
  reviewerName?: string
  canApproveOrReject: boolean
  canArchive: boolean
  onApprove: (leave: LeaveRecord) => void
  onReject: (leave: LeaveRecord) => void
  onArchive: (leave: LeaveRecord) => void
  onViewEmployeeProfile: (employeeId: string) => void
  onViewEmployeeLeaveHistory?: (employeeId: string) => void
}

export function LeaveDetailsDrawerContent({
  leave: initialLeave,
  employee,
  reviewerName,
  canApproveOrReject,
  canArchive,
  onApprove,
  onReject,
  onArchive,
  onViewEmployeeProfile,
  onViewEmployeeLeaveHistory,
}: LeaveDetailsDrawerContentProps) {
  const detailQuery = useLeave(initialLeave.id)
  const leave = detailQuery.data ?? initialLeave

  const capacityWindow = useMemo(() => getCapacityWindow('week'), [])
  const capacityState = useEmployeeCapacity({
    employeeId: leave.user_id,
    workingDays: capacityWindow.workingDays,
    rangeStart: capacityWindow.rangeStart,
    rangeEnd: capacityWindow.rangeEnd,
  })

  const days = calculateLeaveDays(leave.start_date, leave.end_date)
  const isPending = leave.status === 'pending'
  const availabilityBadge = capacityState.capacity
    ? getAvailabilityBadge(capacityState.capacity.availabilityStatus)
    : null

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={getLeaveStatusBadgeVariant(leave.status)}>
            {formatLeaveStatusLabel(leave.status)}
          </Badge>
          <Badge variant="outline">
            {formatLeaveTypeLabel(leave.leave_type)} Leave
          </Badge>
        </div>
        <span className="truncate font-mono text-xs text-muted-foreground" title={leave.id}>
          {formatId(leave.id, ID_PREFIXES.LEAVE, leave.short_code)}
        </span>
      </div>

      {(isPending && canApproveOrReject) || canArchive || employee ? (
        <div className="flex flex-wrap gap-2">
          {isPending && canApproveOrReject ? (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => onApprove(leave)}
              >
                <CheckCircle2 aria-hidden="true" className="size-3.5" />
                <span>Approve</span>
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => onReject(leave)}
              >
                <XCircle aria-hidden="true" className="size-3.5" />
                <span>Reject</span>
              </Button>
            </>
          ) : null}

          {canArchive ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onArchive(leave)}
            >
              <Archive aria-hidden="true" className="size-3.5" />
              <span>Archive</span>
            </Button>
          ) : null}

          {employee ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onViewEmployeeProfile(employee.id)}
              >
                <ExternalLink aria-hidden="true" className="size-3.5" />
                <span>Employee Profile</span>
              </Button>
              {onViewEmployeeLeaveHistory ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onViewEmployeeLeaveHistory(employee.id)}
                >
                  <History aria-hidden="true" className="size-3.5" />
                  <span>Leave History</span>
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-foreground">
            <User aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <span className="font-medium">
              {employee?.full_name ?? leave.user_id}
            </span>
          </div>
          <span className="truncate font-mono text-muted-foreground" title={leave.user_id}>
            {formatId(leave.user_id, ID_PREFIXES.EMPLOYEE)}
          </span>
        </div>

        <div className="flex items-center gap-2 text-muted-foreground">
          <Building2 aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            {employee?.department || 'Department unavailable'} ·{' '}
            {formatUserRoleLabel(employee?.role)}
          </span>
        </div>

        {employee ? (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <Mail aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{employee.email}</span>
            </div>
            <StatusBadge label={employee.is_active ? 'Active' : 'Inactive'} />
          </div>
        ) : null}
      </div>

      <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <Gauge aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <span>Employee Capacity ({capacityWindow.rangeStart} to {capacityWindow.rangeEnd})</span>
          </span>
          {availabilityBadge ? (
            <Badge variant={availabilityBadge.variant}>
              {availabilityBadge.label}
            </Badge>
          ) : null}
        </div>
        {capacityState.isLoading ? (
          <p className="text-muted-foreground">Loading capacity...</p>
        ) : capacityState.isError || !capacityState.capacity ? (
          <p className="text-muted-foreground">
            Daily capacity:{' '}
            {employee ? `${employee.daily_capacity_hrs} hrs/day` : 'Unavailable'}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <p className="text-muted-foreground">Available Capacity</p>
              <p className="font-semibold text-foreground tabular-nums">
                {capacityState.capacity.remainingCapacityHours} hrs
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Assigned Workload</p>
              <p className="font-semibold text-foreground tabular-nums">
                {capacityState.capacity.assignedWorkloadHours} hrs
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-border p-3">
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            <span>Start Date</span>
          </p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {leave.start_date}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            <span>End Date</span>
          </p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {leave.end_date}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <Clock aria-hidden="true" className="size-3.5" />
            <span>Total Days</span>
          </p>
          <p className="mt-1 font-semibold text-foreground tabular-nums">
            {days} {days === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Submitted Date</p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {formatKolkataBusinessDate(leave.created_at)}
          </p>
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
        <p className="font-medium text-foreground">Review &amp; Status Details</p>
        {leave.status !== 'pending' ? (
          <div className="space-y-1 text-muted-foreground">
            <p>
              Status:{' '}
              <span className="font-medium text-foreground">
                {formatLeaveStatusLabel(leave.status)}
              </span>
            </p>
            <p>
              Reviewer:{' '}
              <span className="font-medium text-foreground">
                {reviewerName ?? leave.approved_by ?? 'Authorized Reviewer'}
              </span>
            </p>
            {leave.status === 'rejected' && leave.rejection_note ? (
              <p>
                Rejection Reason:{' '}
                <span className="whitespace-pre-wrap font-medium text-foreground">
                  {leave.rejection_note}
                </span>
              </p>
            ) : null}
            <p>
              Updated:{' '}
              <span className="tabular-nums">
                {formatKolkataBusinessDate(leave.updated_at)}
              </span>
            </p>
            {leave.rejection_note?.trim() ? (
              <div className="mt-2 rounded-md border border-border bg-muted/40 p-2.5">
                <p className="font-medium text-foreground">
                  {leave.status === 'rejected' ? 'Rejection Reason' : 'Review Note'}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-foreground">
                  {leave.rejection_note.trim()}
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-muted-foreground">
            Awaiting review via authorized reviewer.
          </p>
        )}
      </div>
    </div>
  )
}
