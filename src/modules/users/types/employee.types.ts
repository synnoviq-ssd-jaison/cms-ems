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

export type EmployeeTaskPriority = 'High' | 'Medium' | 'Low'

export type EmployeeTaskStatus = 'In Progress' | 'Pending Review' | 'Planned'

export interface EmployeeAssignedTask {
  id: string
  employeeId: string
  title: string
  projectName: string
  dueDate: string
  priority: EmployeeTaskPriority
  status: EmployeeTaskStatus
}

export type EmployeeLeaveType = 'Annual' | 'Sick' | 'Casual' | 'Unpaid'

export type EmployeeLeaveStatus = 'Approved' | 'Pending' | 'Rejected' | 'Cancelled'

export interface EmployeeLeaveRecord {
  id: string
  employeeId: string
  leaveType: EmployeeLeaveType
  startDate: string
  endDate: string
  days: number
  status: EmployeeLeaveStatus
  reason: string
  reviewedBy?: string
}

export interface EmployeeLeaveSummary {
  annualAllowanceDays: number
  approvedDaysUsed: number
  remainingDays: number
  pendingRequestsCount: number
  currentApprovedWindow?: string
}
