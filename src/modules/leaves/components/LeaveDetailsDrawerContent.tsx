import {
  Ban,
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
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { getLeaveStatusBadgeVariant } from '@/modules/leaves/utils/leave-helpers'
import type { LeaveRequest } from '@/modules/leaves/types/leave.types'
import type { Employee } from '@/modules/users/types/employee.types'

export interface LeaveDetailsDrawerContentProps {
  request: LeaveRequest
  employee: Employee | undefined
  canApproveOrReject: boolean
  canCancel: boolean
  onApprove: (request: LeaveRequest) => void
  onReject: (request: LeaveRequest) => void
  onCancelRequest: (request: LeaveRequest) => void
  onViewEmployeeProfile: (employeeId: string) => void
  onViewEmployeeLeaveHistory?: (employeeId: string) => void
}

export function LeaveDetailsDrawerContent({
  request,
  employee,
  canApproveOrReject,
  canCancel,
  onApprove,
  onReject,
  onCancelRequest,
  onViewEmployeeProfile,
  onViewEmployeeLeaveHistory,
}: LeaveDetailsDrawerContentProps) {
  const isPending = request.status === 'Pending'

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={getLeaveStatusBadgeVariant(request.status)}>
            {request.status}
          </Badge>
          <Badge variant="outline">{request.leaveType} Leave</Badge>
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {request.id}
        </span>
      </div>

      {/* Action controls */}
      {(isPending && canApproveOrReject) || canCancel || employee ? (
        <div className="flex flex-wrap gap-2">
          {isPending && canApproveOrReject ? (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => onApprove(request)}
              >
                <CheckCircle2 aria-hidden="true" className="size-3.5" />
                <span>Approve</span>
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => onReject(request)}
              >
                <XCircle aria-hidden="true" className="size-3.5" />
                <span>Reject</span>
              </Button>
            </>
          ) : null}

          {canCancel ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onCancelRequest(request)}
            >
              <Ban aria-hidden="true" className="size-3.5" />
              <span>Cancel Request</span>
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

      {/* Employee details */}
      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-foreground">
            <User aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <span className="font-medium">
              {employee?.fullName ?? 'Unknown Employee'}
            </span>
          </div>
          <span className="font-mono text-muted-foreground">
            {request.employeeId}
          </span>
        </div>

        <div className="flex items-center gap-2 text-muted-foreground">
          <Building2 aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            {employee
              ? `${employee.department} · ${employee.jobTitle}`
              : 'Department unavailable'}
          </span>
        </div>

        {employee ? (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <Mail aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{employee.email}</span>
            </div>
            <StatusBadge label={employee.activeStatus} />
          </div>
        ) : null}
      </div>

      {/* Capacity presentation slot (ready for backend useEmployeeCapacity hook) */}
      {employee ? (
        <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Gauge aria-hidden="true" className="size-3.5 text-muted-foreground" />
              <span>Employee Capacity</span>
            </span>
            <StatusBadge label={employee.availability} />
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Current Workload Allocation</span>
            <span className="font-medium text-foreground tabular-nums">
              {employee.capacity}%
            </span>
          </div>
          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{
                width: `${Math.min(100, Math.max(0, employee.capacity))}%`,
              }}
            />
          </div>
        </div>
      ) : null}

      {/* Duration & dates */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-border p-3">
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            <span>Start Date</span>
          </p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {request.startDate}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            <span>End Date</span>
          </p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {request.endDate}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <Clock aria-hidden="true" className="size-3.5" />
            <span>Number of Days</span>
          </p>
          <p className="mt-1 font-semibold text-foreground tabular-nums">
            {request.days} {request.days === 1 ? 'day' : 'days'}
          </p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Submitted On</p>
          <p className="mt-1 font-medium text-foreground tabular-nums">
            {request.submittedAt}
          </p>
        </div>
      </div>

      {/* Reason */}
      <div className="space-y-1.5 rounded-lg border border-border p-3.5 text-xs">
        <p className="font-medium text-foreground">Reason</p>
        <p className="leading-relaxed text-muted-foreground">{request.reason}</p>
      </div>

      {/* Review / decision metadata */}
      <div className="space-y-2 rounded-lg border border-border p-3.5 text-xs">
        <p className="font-medium text-foreground">Review &amp; Status Details</p>
        {request.reviewedBy || request.decisionNote ? (
          <div className="space-y-1 text-muted-foreground">
            {request.reviewedBy ? (
              <p>
                Reviewed by{' '}
                <span className="font-medium text-foreground">
                  {request.reviewedBy}
                </span>
                {request.reviewedAt ? ` on ${request.reviewedAt}` : ''}
              </p>
            ) : null}
            {request.decisionNote ? (
              <p className="leading-relaxed">{request.decisionNote}</p>
            ) : null}
          </div>
        ) : (
          <p className="text-muted-foreground">
            Awaiting review from an authorized lead, system manager, or director.
          </p>
        )}
      </div>
    </div>
  )
}
