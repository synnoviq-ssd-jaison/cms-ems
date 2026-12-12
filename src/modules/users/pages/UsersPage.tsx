import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth, type UserRole } from '@/modules/auth'
import { EditEmployeeModal } from '@/modules/users/components/EditEmployeeModal'
import { EmployeeFiltersBar } from '@/modules/users/components/EmployeeFiltersBar'
import { EmployeeTable } from '@/modules/users/components/EmployeeTable'
import { InviteEmployeeModal } from '@/modules/users/components/InviteEmployeeModal'
import {
  useDepartments,
  useEmployees,
  useInviteEmployeeMutation,
  useSetUserRoleMutation,
  useToggleEmployeeActiveMutation,
  useUpdateEmployeeMutation,
} from '@/modules/users/hooks/useUsers'
import type {
  InviteEmployeeFormValues,
  UpdateEmployeeFormValues,
} from '@/modules/users/schemas/users.schemas'
import type { EmployeeFilters, EmployeeRecord } from '@/modules/users/types/users.types'

export function UsersPage() {
  const { user } = useAuth()
  const [filters, setFilters] = useState<EmployeeFilters>({
    search: '',
    departmentId: 'all',
    status: 'all',
  })
  const [inviteOpen, setInviteOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const departmentsQuery = useDepartments()
  const employeesQuery = useEmployees(filters)
  const inviteMutation = useInviteEmployeeMutation()
  const updateMutation = useUpdateEmployeeMutation()
  const roleMutation = useSetUserRoleMutation()
  const toggleActiveMutation = useToggleEmployeeActiveMutation()

  if (user?.role !== 'director') {
    return (
      <main className="p-6">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          Access denied. Director role is required to manage users.
        </div>
      </main>
    )
  }

  const handleInviteSubmit = async (values: InviteEmployeeFormValues) => {
    await inviteMutation.mutateAsync(values)
    setInviteOpen(false)
  }

  const handleEditSubmit = async (
    employeeId: string,
    values: UpdateEmployeeFormValues,
    nextRole: UserRole,
  ) => {
    await updateMutation.mutateAsync({
      id: employeeId,
      full_name: values.full_name,
      department_id: values.department_id,
      daily_capacity_hours: values.daily_capacity_hours,
      is_active: values.is_active,
    })

    if (editingEmployee && editingEmployee.role !== nextRole) {
      await roleMutation.mutateAsync({
        userId: employeeId,
        role: nextRole,
      })
    }

    setEditingEmployee(null)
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

  const departments = departmentsQuery.data ?? []
  const employees = employeesQuery.data ?? []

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
          departments={departments}
          isTogglingId={togglingId}
          onEdit={setEditingEmployee}
          onToggleActive={handleToggleActive}
        />
      )}

      <InviteEmployeeModal
        open={inviteOpen}
        departments={departments}
        isSubmitting={inviteMutation.isPending}
        errorMessage={
          inviteMutation.error instanceof Error ? inviteMutation.error.message : null
        }
        onClose={() => setInviteOpen(false)}
        onSubmit={handleInviteSubmit}
      />

      <EditEmployeeModal
        employee={editingEmployee}
        departments={departments}
        isSubmitting={updateMutation.isPending || roleMutation.isPending}
        errorMessage={
          updateMutation.error instanceof Error
            ? updateMutation.error.message
            : roleMutation.error instanceof Error
              ? roleMutation.error.message
              : null
        }
        onClose={() => setEditingEmployee(null)}
        onSubmit={handleEditSubmit}
      />
    </main>
  )
}
