export { UsersPage } from '@/modules/users/pages/UsersPage'
export { EmployeeDirectoryPage } from '@/modules/users/pages/EmployeeDirectoryPage'
export { EmployeeProfilePage } from '@/modules/users/pages/EmployeeProfilePage'
export {
  useDirectoryEmployee,
  useDirectoryEmployees,
  useEmployeeCapacity,
} from '@/modules/users/hooks/useEmployeeDirectory'
export {
  calculateEmployeeCapacity,
  countApprovedLeaveDays,
  getDirectoryEmployeeById,
  listDirectoryEmployees,
} from '@/modules/users/services/employee-capacity.service'
export type {
  AvailabilityStatus,
  DirectoryFilters,
  EmployeeCapacitySummary,
} from '@/modules/users/services/employee-capacity.service'
export {
  buildDirectoryDepartmentOptions,
  computeEmployeeDirectorySummary,
  filterDirectoryEmployees,
  formatUserRoleLabel,
  getCapacityWindow,
} from '@/modules/users/utils/employee-directory'
export { executeEmployeeEdit } from '@/modules/users/utils/employee-update'
export type { EmployeeUpdateOutcome } from '@/modules/users/utils/employee-update'
export type {
  CapacityWindowPreset,
  DirectoryRoleFilter,
  DirectoryStatusFilter,
  EmployeeDirectorySummary,
} from '@/modules/users/utils/employee-directory'
export {
  canViewEmployeeLeaveDetails,
  formatKolkataBusinessDate,
  formatLeaveStatusLabel,
  formatTaskLabel,
  getAvailabilityBadge,
  getLeaveStatusBadgeVariant,
  getTaskPriorityBadgeVariant,
  getTaskStatusBadgeVariant,
} from '@/modules/users/utils/employee-profile'
export { EmployeeFiltersBar } from '@/modules/users/components/EmployeeFiltersBar'
export { EmployeeTable } from '@/modules/users/components/EmployeeTable'
export { InviteEmployeeModal } from '@/modules/users/components/InviteEmployeeModal'
export { EditEmployeeModal } from '@/modules/users/components/EditEmployeeModal'
export {
  useEmployees,
  useInviteEmployeeMutation,
  useSetUserRoleMutation,
  useToggleEmployeeActiveMutation,
  useUpdateEmployeeAndRoleMutation,
  useUpdateEmployeeMutation,
} from '@/modules/users/hooks/useUsers'
export {
  assertDirectorAccess,
  inviteEmployee,
  listEmployees,
  setUserRole,
  toggleEmployeeActive,
  updateEmployeeProfile,
  updateEmployeeProfileAndRole,
} from '@/modules/users/services/users.service'
export {
  genderCategorySchema,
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
  UpdateEmployeeAndRoleInput,
  UpdateEmployeeInput,
  UsersErrorCode,
} from '@/modules/users/types/users.types'
