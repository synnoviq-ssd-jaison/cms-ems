export type EmployeeAvailability = 'Available' | 'Busy' | 'On Leave'

export type EmployeeActiveStatus = 'Active' | 'Inactive'

/**
 * Placeholder/mock role values for frontend UI demonstration only.
 * Replace with verified backend `app_role` enum values once provided.
 */
export type SampleEmployeeRole =
  | 'admin_sample'
  | 'manager_sample'
  | 'staff_sample'
  | 'viewer_sample'

export interface SampleRoleOption {
  value: SampleEmployeeRole
  label: string
  description: string
}

export interface Employee {
  id: string
  fullName: string
  email: string
  jobTitle: string
  department: string
  capacity: number
  sampleRole: SampleEmployeeRole
  availability: EmployeeAvailability
  activeStatus: EmployeeActiveStatus
  location: string
  assignedProjectsCount: number
  manager: string
  joinedDate: string
}

export interface UserProfileFormInput {
  profileName: string
  department: string
  capacity: number
  activeStatus: EmployeeActiveStatus
}

export interface AssignRoleFormInput {
  sampleRole: SampleEmployeeRole
}
