export { UsersPage } from '@/modules/users/pages/UsersPage'
export { EmployeeDirectoryPage } from '@/modules/users/pages/EmployeeDirectoryPage'
export { EmployeeProfilePage } from '@/modules/users/pages/EmployeeProfilePage'
export {
  assignEmployeeSampleRole,
  getEmployeeById,
  resetEmployeeDemoStore,
  saveEmployeeProfile,
  useEmployeeStore,
} from '@/modules/users/services/employees.store'
export {
  canViewEmployeeLeaveDetails,
  formatDailyWorkingCapacity,
  getLeaveStatusBadgeVariant,
  getTaskPriorityBadgeVariant,
  getTaskStatusBadgeVariant,
} from '@/modules/users/utils/employee-profile'
export {
  buildDepartmentOptions,
  computeEmployeeDirectorySummary,
  filterEmployees,
} from '@/modules/users/utils/employee-directory'
export type {
  ActiveStatusFilter,
  AvailabilityFilter,
  EmployeeDirectoryFilters,
  EmployeeDirectorySummary,
} from '@/modules/users/utils/employee-directory'
export { EmployeeFiltersBar } from '@/modules/users/components/EmployeeFiltersBar'
export { EmployeeTable } from '@/modules/users/components/EmployeeTable'
export { InviteEmployeeModal } from '@/modules/users/components/InviteEmployeeModal'
export { EditEmployeeModal } from '@/modules/users/components/EditEmployeeModal'
export {
  useEmployees,
  useInviteEmployeeMutation,
  useSetUserRoleMutation,
  useToggleEmployeeActiveMutation,
  useUpdateEmployeeMutation,
} from '@/modules/users/hooks/useUsers'
export {
  assertDirectorAccess,
  inviteEmployee,
  listEmployees,
  setUserRole,
  toggleEmployeeActive,
  updateEmployeeProfile,
} from '@/modules/users/services/users.service'
export {
  inviteEmployeeSchema,
  setUserRoleSchema,
  updateEmployeeSchema,
  userRoleSchema,
} from '@/modules/users/schemas/users.schemas'
export { UsersModuleError } from '@/modules/users/types/users.types'
export type {
  EmployeeFilters,
  EmployeeRecord,
  InviteEmployeeInput,
  SetUserRoleInput,
  UpdateEmployeeInput,
  UsersErrorCode,
} from '@/modules/users/types/users.types'
