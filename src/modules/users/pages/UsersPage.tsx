import { useMemo, useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth, type UserRole } from '@/modules/auth'
import { EditEmployeeModal } from '@/modules/users/components/EditEmployeeModal'
import { EmployeeFiltersBar } from '@/modules/users/components/EmployeeFiltersBar'
import { EmployeeTable } from '@/modules/users/components/EmployeeTable'
import { InviteEmployeeModal } from '@/modules/users/components/InviteEmployeeModal'
import {
  useEmployees,
  useInviteEmployeeMutation,
  useResendInviteMutation,
  useSetUserRoleMutation,
  useToggleEmployeeActiveMutation,
  useUpdateEmployeeMutation,
} from '@/modules/users/hooks/useUsers'
import type {
  InviteEmployeeFormValues,
  UpdateEmployeeFormValues,
} from '@/modules/users/schemas/users.schemas'
import type { EmployeeFilters, EmployeeRecord } from '@/modules/users/types/users.types'
import { executeEmployeeEdit } from '@/modules/users/utils/employee-update'

export function UsersPage() {
  const { user } = useAuth()
  const [filters, setFilters] = useState<EmployeeFilters>({
    search: '',
    department: 'all',
    status: 'all',
  })
  const [inviteOpen, setInviteOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [resendingId, setResendingId] = useState<string | null>(null)
  const [resendCooldowns, setResendCooldowns] = useState<Record<string, number>>({})
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const employeesQuery = useEmployees(filters)
  const inviteMutation = useInviteEmployeeMutation()
  const updateMutation = useUpdateEmployeeMutation()
  const roleMutation = useSetUserRoleMutation()
  const toggleActiveMutation = useToggleEmployeeActiveMutation()
  const resendInviteMutation = useResendInviteMutation()

  const employees = employeesQuery.data ?? []
  const departments = useMemo(
    () => Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort(),
    [employees],
  )

  if (user?.role !== 'director') {
    return (
      <main className="p-6">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          Access denied. Director role is required to manage users.
        </div>
      </main>
    )
  }

  const openEditEmployee = (employee: EmployeeRecord) => {
    updateMutation.reset()
    roleMutation.reset()
    setActionNotice(null)
    setActionError(null)
    setEditingEmployee(employee)
  }

  const closeEditEmployee = () => {
    updateMutation.reset()
    roleMutation.reset()
    setEditingEmployee(null)
  }

  const handleInviteSubmit = async (values: InviteEmployeeFormValues) => {
    await inviteMutation.mutateAsync(values)
    setInviteOpen(false)
  }

  const handleEditSubmit = async (
    _employeeId: string,
    values: UpdateEmployeeFormValues,
    nextRole: UserRole,
  ) => {
    if (!editingEmployee) {
      return
    }
    setActionNotice(null)
    setActionError(null)

    const result = await executeEmployeeEdit({
      employee: editingEmployee,
      values,
      nextRole,
      updateProfile: (input) => updateMutation.mutateAsync(input),
      setRole: (input) => roleMutation.mutateAsync(input),
    })

    if (result.status === 'unchanged') {
      setEditingEmployee(null)
      if (result.genderCategoryPendingBackend) {
        setActionNotice(
          'No database changes were saved. Backend persistence for gender_category is pending deployment.',
        )
      }
      return
    }

    if (result.status === 'partial_failure') {
      // Sync local snapshot to the committed profile fields so retrying only updates role,
      // while closing the modal after refreshing queries prevents stale pre-edit state.
      setEditingEmployee(null)
      setActionNotice(
        result.genderCategoryPendingBackend
          ? `Profile changes for ${result.updatedEmployee.full_name} were saved. gender_category was not persisted (backend contract pending).`
          : `Profile changes for ${result.updatedEmployee.full_name} were saved.`,
      )
      setActionError(
        `Role update to ${nextRole} failed (${result.errorMessage}). Reopen Edit to retry the role change.`,
      )
      return
    }

    setEditingEmployee(null)
    setActionNotice(
      result.genderCategoryPendingBackend
        ? `Updated ${result.updatedEmployee.full_name}. Note: gender_category was not persisted because backend support is pending deployment.`
        : `Updated ${result.updatedEmployee.full_name}.`,
    )
  }

  const handleToggleActive = async (employee: EmployeeRecord) => {
    setTogglingId(employee.id)
    try {
      await toggleActiveMutation.mutateAsync({
        employee,
        isActive: !employee.is_active,
      })
    } finally {
      setTogglingId(null)
    }
  }

  const handleResendInvite = async (employee: EmployeeRecord) => {
    const cooldownUntil = resendCooldowns[employee.id] ?? 0
    if (Date.now() < cooldownUntil) {
      setActionError('Please wait before resending another invitation email.')
      return
    }
    setActionNotice(null)
    setActionError(null)
    setResendingId(employee.id)
    try {
      await resendInviteMutation.mutateAsync(employee.email)
      setResendCooldowns((prev) => ({ ...prev, [employee.id]: Date.now() + 60_000 }))
      setActionNotice(`Password setup link sent to ${employee.email}.`)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to send password setup link.',
      )
    } finally {
      setResendingId(null)
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">User Management</h1>
          <p className="text-sm text-muted-foreground">
            Manage employees, roles, departments, and daily capacity.
          </p>
        </div>

        <Button type="button" onClick={() => setInviteOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Invite Employee
        </Button>
      </div>

      <EmployeeFiltersBar
        filters={filters}
        departments={departments}
        onChange={setFilters}
      />

      {actionNotice ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {actionNotice}
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {actionError}
        </div>
      ) : null}

      {employeesQuery.isLoading ? (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Loading employees...
        </div>
      ) : employeesQuery.isError ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {employeesQuery.error instanceof Error
            ? employeesQuery.error.message
            : 'Failed to load employees.'}
        </div>
      ) : (
        <EmployeeTable
          employees={employees}
          isTogglingId={togglingId}
          isResendingId={resendingId}
          onEdit={openEditEmployee}
          onToggleActive={handleToggleActive}
          onResendInvite={handleResendInvite}
        />
      )}

      <InviteEmployeeModal
        open={inviteOpen}
        isSubmitting={inviteMutation.isPending}
        errorMessage={
          inviteMutation.error instanceof Error ? inviteMutation.error.message : null
        }
        onClose={() => setInviteOpen(false)}
        onSubmit={handleInviteSubmit}
      />

      <EditEmployeeModal
        employee={editingEmployee}
        isSubmitting={updateMutation.isPending || roleMutation.isPending}
        errorMessage={
          updateMutation.error instanceof Error
            ? updateMutation.error.message
            : roleMutation.error instanceof Error
              ? roleMutation.error.message
              : null
        }
        onClose={closeEditEmployee}
        onSubmit={handleEditSubmit}
      />
    </main>
  )
}
