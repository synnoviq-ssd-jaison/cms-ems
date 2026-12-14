import { useSyncExternalStore } from 'react'
import type { UserProfile } from '@/modules/auth'
import { MOCK_LEAVE_REQUESTS } from '@/modules/leaves/services/leaves.mock'
import {
  LeaveModuleError,
  type CreateLeaveRequestInput,
  type LeaveRequest,
} from '@/modules/leaves/types/leave.types'
import {
  calculateLeaveDays,
  canApproveOrRejectLeave,
  canCancelLeaveRequest,
  canReviewLeaveRequest,
  canSubmitLeaveForEmployee,
  isOwnLeaveRequest,
} from '@/modules/leaves/utils/leave-helpers'
import { getEmployeeById, useEmployeeStore } from '@/modules/users/services/employees.store'
import type { Employee } from '@/modules/users/types/employee.types'

type Listener = () => void

let leaveRequestsState: LeaveRequest[] = [...MOCK_LEAVE_REQUESTS]
let hasDemoChangesState = false
let nextRequestSequence = 1008
const listeners = new Set<Listener>()

function emitChange(): void {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getRequestsSnapshot(): LeaveRequest[] {
  return leaveRequestsState
}

function getHasChangesSnapshot(): boolean {
  return hasDemoChangesState
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function getLeaveRequestById(requestId: string): LeaveRequest | undefined {
  return leaveRequestsState.find((item) => item.id === requestId)
}

export function createLeaveRequest(
  input: CreateLeaveRequestInput,
  actor: Pick<UserProfile, 'role' | 'email'> | null | undefined,
  employeesSnapshot?: readonly Employee[],
): LeaveRequest {
  if (!actor) {
    throw new LeaveModuleError(
      'UNAUTHORIZED',
      'Sign in to submit a leave request.',
    )
  }

  const targetEmployee = employeesSnapshot
    ? employeesSnapshot.find((item) => item.id === input.employeeId)
    : getEmployeeById(input.employeeId)

  if (!targetEmployee) {
    throw new LeaveModuleError(
      'NOT_FOUND',
      `Employee ${input.employeeId} could not be found.`,
    )
  }

  const allEmployees = employeesSnapshot ?? [targetEmployee]
  if (!canSubmitLeaveForEmployee(actor, targetEmployee, allEmployees)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'You are only permitted to submit leave requests for your own active profile.',
    )
  }

  const days = calculateLeaveDays(input.startDate, input.endDate)
  if (days <= 0) {
    throw new LeaveModuleError(
      'VALIDATION_ERROR',
      'Enter a valid date range where end date is on or after start date.',
    )
  }

  const trimmedReason = input.reason.trim()
  if (trimmedReason.length < 5) {
    throw new LeaveModuleError(
      'VALIDATION_ERROR',
      'Leave reason must be at least 5 characters.',
    )
  }

  const newRequest: LeaveRequest = {
    id: `LR-${nextRequestSequence++}`,
    employeeId: targetEmployee.id,
    leaveType: input.leaveType,
    startDate: input.startDate,
    endDate: input.endDate,
    days,
    reason: trimmedReason,
    status: 'Pending',
    submittedAt: getTodayIso(),
    submittedByEmail: actor.email,
  }

  leaveRequestsState = [newRequest, ...leaveRequestsState]
  hasDemoChangesState = true
  emitChange()
  return newRequest
}

export function approveLeaveRequest(
  requestId: string,
  actor:
    | (Pick<UserProfile, 'role' | 'full_name'> & {
        email?: string
        department?: string
      })
    | null
    | undefined,
  decisionNote?: string,
): LeaveRequest {
  if (!actor) {
    throw new LeaveModuleError('UNAUTHORIZED', 'Sign in to approve requests.')
  }
  if (!canApproveOrRejectLeave(actor.role)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'Only directors, system managers, or department leads can approve leave requests.',
    )
  }

  const existing = getLeaveRequestById(requestId)
  if (!existing) {
    throw new LeaveModuleError('NOT_FOUND', 'Leave request not found.')
  }
  if (existing.status !== 'Pending') {
    throw new LeaveModuleError(
      'INVALID_STATUS_TRANSITION',
      `Only pending requests can be approved (current status: ${existing.status}).`,
    )
  }

  const employee = getEmployeeById(existing.employeeId)
  if (actor.email && isOwnLeaveRequest({ email: actor.email }, existing, employee)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'You cannot approve your own leave request.',
    )
  }
  if (!canReviewLeaveRequest(actor, existing, employee)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'Department leads can only approve leave requests within their own department.',
    )
  }

  const updated: LeaveRequest = {
    ...existing,
    status: 'Approved',
    reviewedBy: actor.full_name,
    reviewedAt: getTodayIso(),
    decisionNote: decisionNote?.trim() || 'Approved.',
  }

  leaveRequestsState = leaveRequestsState.map((item) =>
    item.id === requestId ? updated : item,
  )
  hasDemoChangesState = true
  emitChange()
  return updated
}

export function rejectLeaveRequest(
  requestId: string,
  actor:
    | (Pick<UserProfile, 'role' | 'full_name'> & {
        email?: string
        department?: string
      })
    | null
    | undefined,
  decisionNote: string,
): LeaveRequest {
  if (!actor) {
    throw new LeaveModuleError('UNAUTHORIZED', 'Sign in to reject requests.')
  }
  if (!canApproveOrRejectLeave(actor.role)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'Only directors, system managers, or department leads can reject leave requests.',
    )
  }

  const existing = getLeaveRequestById(requestId)
  if (!existing) {
    throw new LeaveModuleError('NOT_FOUND', 'Leave request not found.')
  }
  if (existing.status !== 'Pending') {
    throw new LeaveModuleError(
      'INVALID_STATUS_TRANSITION',
      `Only pending requests can be rejected (current status: ${existing.status}).`,
    )
  }

  const employee = getEmployeeById(existing.employeeId)
  if (actor.email && isOwnLeaveRequest({ email: actor.email }, existing, employee)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'You cannot reject your own leave request.',
    )
  }
  if (!canReviewLeaveRequest(actor, existing, employee)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'Department leads can only reject leave requests within their own department.',
    )
  }

  const trimmedNote = decisionNote.trim()
  if (trimmedNote.length < 3) {
    throw new LeaveModuleError(
      'VALIDATION_ERROR',
      'Provide a brief reason for rejecting the leave request.',
    )
  }

  const updated: LeaveRequest = {
    ...existing,
    status: 'Rejected',
    reviewedBy: actor.full_name,
    reviewedAt: getTodayIso(),
    decisionNote: trimmedNote,
  }

  leaveRequestsState = leaveRequestsState.map((item) =>
    item.id === requestId ? updated : item,
  )
  hasDemoChangesState = true
  emitChange()
  return updated
}

export function cancelLeaveRequest(
  requestId: string,
  actor: Pick<UserProfile, 'role' | 'email' | 'full_name'> | null | undefined,
  employee?: Employee,
): LeaveRequest {
  if (!actor) {
    throw new LeaveModuleError('UNAUTHORIZED', 'Sign in to cancel requests.')
  }

  const existing = getLeaveRequestById(requestId)
  if (!existing) {
    throw new LeaveModuleError('NOT_FOUND', 'Leave request not found.')
  }

  if (existing.status !== 'Pending') {
    throw new LeaveModuleError(
      'INVALID_STATUS_TRANSITION',
      `Only pending requests can be cancelled (current status: ${existing.status}).`,
    )
  }

  const targetEmployee = employee ?? getEmployeeById(existing.employeeId)
  if (!canCancelLeaveRequest(actor, existing, targetEmployee)) {
    throw new LeaveModuleError(
      'FORBIDDEN',
      'You are not permitted to cancel this leave request.',
    )
  }

  const updated: LeaveRequest = {
    ...existing,
    status: 'Cancelled',
    decisionNote: `Cancelled by ${actor.full_name}.`,
  }

  leaveRequestsState = leaveRequestsState.map((item) =>
    item.id === requestId ? updated : item,
  )
  hasDemoChangesState = true
  emitChange()
  return updated
}

export function resetLeavesDemoStore(): void {
  leaveRequestsState = [...MOCK_LEAVE_REQUESTS]
  hasDemoChangesState = false
  nextRequestSequence = 1008
  emitChange()
}

export function useLeaveStore() {
  const requests = useSyncExternalStore(
    subscribe,
    getRequestsSnapshot,
    getRequestsSnapshot,
  )
  const hasDemoChanges = useSyncExternalStore(
    subscribe,
    getHasChangesSnapshot,
    getHasChangesSnapshot,
  )
  const { employees } = useEmployeeStore()

  return {
    requests,
    hasDemoChanges,
    employees,
  }
}
