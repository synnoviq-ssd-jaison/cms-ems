export { UsersPage } from '@/modules/users/pages/UsersPage'
export { EmployeeFiltersBar } from '@/modules/users/components/EmployeeFiltersBar'
export { EmployeeTable } from '@/modules/users/components/EmployeeTable'
export { InviteEmployeeModal } from '@/modules/users/components/InviteEmployeeModal'
export { EditEmployeeModal } from '@/modules/users/components/EditEmployeeModal'
export {
  useDepartments,
  useEmployees,
  useInviteEmployeeMutation,
  useSetUserRoleMutation,
  useToggleEmployeeActiveMutation,
  useUpdateEmployeeMutation,
} from '@/modules/users/hooks/useUsers'
export {
  assertDirectorAccess,
  inviteEmployee,
  listDepartments,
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
  Department,
  EmployeeFilters,
  EmployeeRecord,
  InviteEmployeeInput,
  SetUserRoleInput,
  UpdateEmployeeInput,
  UsersErrorCode,
} from '@/modules/users/types/users.types'
