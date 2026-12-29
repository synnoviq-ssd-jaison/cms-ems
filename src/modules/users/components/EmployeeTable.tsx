import { Mail, Pencil, UserCheck, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatShortCode } from '@/lib/business-codes'
import type { EmployeeRecord } from '@/modules/users/types/users.types'
import {
  formatDailyCapacityLabel,
  formatWeeklyCapacityLabel,
} from '@/modules/users/utils/employee-directory'

interface EmployeeTableProps {
  employees: EmployeeRecord[]
  isTogglingId: string | null
  isResendingId: string | null
  onEdit: (employee: EmployeeRecord) => void
  onToggleActive: (employee: EmployeeRecord) => void
  onResendInvite: (employee: EmployeeRecord) => void
}

export function EmployeeTable({
  employees,
  isTogglingId,
  isResendingId,
  onEdit,
  onToggleActive,
  onResendInvite,
}: EmployeeTableProps) {
  if (employees.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        No employees match the current filters.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Employee</th>
            <th className="px-4 py-3 font-medium">Role</th>
            <th className="px-4 py-3 font-medium">Department</th>
            <th className="px-4 py-3 font-medium">Gender</th>
            <th className="px-4 py-3 font-medium">Daily Capacity</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {employees.map((employee) => (
            <tr key={employee.id} className="hover:bg-muted/30">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatShortCode('EMP', employee.id, (employee as EmployeeRecord & { short_code?: string | null }).short_code)}
                  </span>
                  <span className="font-medium">{employee.full_name}</span>
                </div>
                <div className="text-xs text-muted-foreground">{employee.email}</div>
              </td>
              <td className="px-4 py-3 capitalize">{employee.role.replace('_', ' ')}</td>
              <td className="px-4 py-3">{employee.department || 'Unassigned'}</td>
              <td className="px-4 py-3 capitalize">
                {employee.gender_category ?? (
                  <span className="text-xs text-muted-foreground">Not set</span>
                )}
              </td>
              <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                <div>{formatDailyCapacityLabel(employee.daily_capacity_hrs)}</div>
                <div className="text-xs text-muted-foreground">
                  {formatWeeklyCapacityLabel(employee.daily_capacity_hrs)}
                </div>
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                    employee.is_active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-zinc-200 text-zinc-700'
                  }`}
                >
                  {employee.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <div className="inline-flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isResendingId === employee.id}
                    onClick={() => onResendInvite(employee)}
                  >
                    <Mail className="mr-1.5 h-3.5 w-3.5" />
                    {isResendingId === employee.id ? 'Sending...' : 'Resend Invite'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onEdit(employee)}
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isTogglingId === employee.id}
                    onClick={() => onToggleActive(employee)}
                  >
                    {employee.is_active ? (
                      <>
                        <UserX className="mr-1.5 h-3.5 w-3.5" />
                        Deactivate
                      </>
                    ) : (
                      <>
                        <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                        Activate
                      </>
                    )}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
