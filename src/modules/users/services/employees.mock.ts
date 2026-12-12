import type {
  Employee,
  SampleEmployeeRole,
  SampleRoleOption,
} from '@/modules/users/types/employee.types'

/**
 * INTEGRATION BOUNDARY — SYNTHETIC MOCK DATA ONLY
 * ---------------------------------------------------------------------------
 * Sample employee directory entries and placeholder role options for local
 * React state demonstration only. No Supabase RPC calls or database writes
 * are performed. Changes reset on full page refresh.
 */

export const EMPLOYEE_DEPARTMENTS: readonly string[] = [
  'Client Operations',
  'Engineering',
  'Design',
  'Operations',
  'Human Resources',
]

export const SAMPLE_ROLE_OPTIONS: readonly SampleRoleOption[] = [
  {
    value: 'admin_sample',
    label: 'Admin (Sample)',
    description: 'Placeholder admin role for UI demonstration only.',
  },
  {
    value: 'manager_sample',
    label: 'Manager (Sample)',
    description: 'Placeholder team manager role for UI demonstration only.',
  },
  {
    value: 'staff_sample',
    label: 'Staff (Sample)',
    description: 'Placeholder standard staff role for UI demonstration only.',
  },
  {
    value: 'viewer_sample',
    label: 'Viewer (Sample)',
    description: 'Placeholder read-only role for UI demonstration only.',
  },
]

export function getSampleRoleLabel(role: SampleEmployeeRole): string {
  return (
    SAMPLE_ROLE_OPTIONS.find((option) => option.value === role)?.label ??
    'Staff (Sample)'
  )
}

export const MOCK_EMPLOYEES: readonly Employee[] = [
  {
    id: 'EMP-101',
    fullName: 'Maya Lin',
    email: 'maya.lin@cms-ems-example.test',
    jobTitle: 'Senior Account Lead',
    department: 'Client Operations',
    capacity: 90,
    sampleRole: 'manager_sample',
    availability: 'Available',
    activeStatus: 'Active',
    location: 'Chicago, IL',
    assignedProjectsCount: 4,
    manager: 'Jordan Patel',
    joinedDate: '2023-04-10',
  },
  {
    id: 'EMP-102',
    fullName: 'Liam Carter',
    email: 'liam.carter@cms-ems-example.test',
    jobTitle: 'CRM Delivery Specialist',
    department: 'Client Operations',
    capacity: 100,
    sampleRole: 'staff_sample',
    availability: 'Busy',
    activeStatus: 'Active',
    location: 'Austin, TX',
    assignedProjectsCount: 3,
    manager: 'Jordan Patel',
    joinedDate: '2024-01-22',
  },
  {
    id: 'EMP-103',
    fullName: 'Elena Rossi',
    email: 'elena.rossi@cms-ems-example.test',
    jobTitle: 'Implementation Engineer',
    department: 'Engineering',
    capacity: 85,
    sampleRole: 'admin_sample',
    availability: 'Available',
    activeStatus: 'Active',
    location: 'Detroit, MI',
    assignedProjectsCount: 5,
    manager: 'Amina Farooq',
    joinedDate: '2022-09-05',
  },
  {
    id: 'EMP-104',
    fullName: 'Noah Alvarez',
    email: 'noah.alvarez@cms-ems-example.test',
    jobTitle: 'Product Designer',
    department: 'Design',
    capacity: 60,
    sampleRole: 'staff_sample',
    availability: 'On Leave',
    activeStatus: 'Active',
    location: 'Seattle, WA',
    assignedProjectsCount: 2,
    manager: 'Amina Farooq',
    joinedDate: '2024-06-15',
  },
  {
    id: 'EMP-105',
    fullName: 'Rachel Kim',
    email: 'rachel.kim@cms-ems-example.test',
    jobTitle: 'QA Analyst',
    department: 'Engineering',
    capacity: 80,
    sampleRole: 'staff_sample',
    availability: 'Available',
    activeStatus: 'Active',
    location: 'Remote',
    assignedProjectsCount: 3,
    manager: 'Amina Farooq',
    joinedDate: '2025-02-03',
  },
  {
    id: 'EMP-106',
    fullName: 'Victor Mensah',
    email: 'victor.mensah@cms-ems-example.test',
    jobTitle: 'Operations Coordinator',
    department: 'Operations',
    capacity: 0,
    sampleRole: 'viewer_sample',
    availability: 'Busy',
    activeStatus: 'Inactive',
    location: 'Denver, CO',
    assignedProjectsCount: 0,
    manager: 'Jordan Patel',
    joinedDate: '2021-11-12',
  },
]
