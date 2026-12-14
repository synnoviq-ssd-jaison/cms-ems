import { useSyncExternalStore } from 'react'
import { MOCK_EMPLOYEES } from '@/modules/users/services/employees.mock'
import type {
  Employee,
  SampleEmployeeRole,
  UserProfileFormInput,
} from '@/modules/users/types/employee.types'

type Listener = () => void

let employeesState: Employee[] = [...MOCK_EMPLOYEES]
let hasDemoChangesState = false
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

function getEmployeesSnapshot(): Employee[] {
  return employeesState
}

function getHasChangesSnapshot(): boolean {
  return hasDemoChangesState
}

export function getEmployeeById(employeeId: string): Employee | undefined {
  return employeesState.find((employee) => employee.id === employeeId)
}

export function saveEmployeeProfile(
  values: UserProfileFormInput,
  editingEmployeeId?: string,
): Employee | null {
  const trimmedName = values.profileName.trim()

  if (editingEmployeeId) {
    let updatedRecord: Employee | null = null
    employeesState = employeesState.map((employee) => {
      if (employee.id !== editingEmployeeId) return employee
      updatedRecord = {
        ...employee,
        fullName: trimmedName,
        department: values.department,
        capacity: values.capacity,
        activeStatus: values.activeStatus,
      }
      return updatedRecord
    })
    if (updatedRecord) {
      hasDemoChangesState = true
      emitChange()
    }
    return updatedRecord
  }

  const slug =
    trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '') || 'user'

  const newEmployee: Employee = {
    id: `EMP-${107 + employeesState.length}`,
    fullName: trimmedName,
    email: `${slug}@cms-ems-example.test`,
    jobTitle: 'Team Member (Sample)',
    department: values.department,
    capacity: values.capacity,
    sampleRole: 'staff_sample',
    availability: values.activeStatus === 'Active' ? 'Available' : 'Busy',
    activeStatus: values.activeStatus,
    location: 'Remote',
    assignedProjectsCount: 0,
    manager: 'Workspace Lead',
    joinedDate: new Date().toISOString().slice(0, 10),
  }

  employeesState = [newEmployee, ...employeesState]
  hasDemoChangesState = true
  emitChange()
  return newEmployee
}

export function assignEmployeeSampleRole(
  employeeId: string,
  newRole: SampleEmployeeRole,
): Employee | null {
  let updatedRecord: Employee | null = null
  employeesState = employeesState.map((employee) => {
    if (employee.id !== employeeId) return employee
    updatedRecord = {
      ...employee,
      sampleRole: newRole,
    }
    return updatedRecord
  })
  if (updatedRecord) {
    hasDemoChangesState = true
    emitChange()
  }
  return updatedRecord
}

export function resetEmployeeDemoStore(): void {
  employeesState = [...MOCK_EMPLOYEES]
  hasDemoChangesState = false
  emitChange()
}

export function useEmployeeStore() {
  const employees = useSyncExternalStore(
    subscribe,
    getEmployeesSnapshot,
    getEmployeesSnapshot,
  )
  const hasDemoChanges = useSyncExternalStore(
    subscribe,
    getHasChangesSnapshot,
    getHasChangesSnapshot,
  )

  return {
    employees,
    hasDemoChanges,
  }
}
