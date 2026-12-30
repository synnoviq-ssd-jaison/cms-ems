import type { UserRole } from '@/modules/auth'
import { formatId, ID_PREFIXES } from '@/utils/formatId'

export interface AttributionUser {
  id?: string
  full_name?: string | null
  role?: UserRole | string | null
  designation?: string | null
  position?: string | null
  short_code?: string | null
  department?: string | null
}

export interface UserAttributionParts {
  name: string
  employeeId: string
  position: string
  formatted: string
}

const ROLE_LABELS: Record<string, string> = {
  director: 'Director',
  system_manager: 'System Manager',
  dept_lead: 'Department Lead',
  employee: 'Employee',
}

export function formatUserRoleLabel(
  role?: string | null,
  designation?: string | null,
): string {
  const cleanDesignation = designation?.trim()
  if (cleanDesignation) {
    return cleanDesignation
  }
  const cleanRole = role?.trim().toLowerCase()
  if (!cleanRole) {
    return 'N/A'
  }
  return ROLE_LABELS[cleanRole] ?? role!.trim()
}

export function getUserAttributionParts(
  userId: string | null | undefined,
  usersById: ReadonlyMap<string, AttributionUser>,
  missingFallback: 'N/A' | 'Pending' = 'N/A',
): UserAttributionParts {
  const cleanId = typeof userId === 'string' ? userId.trim() : ''
  if (!cleanId) {
    return {
      name: missingFallback,
      employeeId: missingFallback,
      position: missingFallback,
      formatted: missingFallback,
    }
  }

  const user = usersById.get(cleanId)
  if (!user) {
    const employeeId = formatId(cleanId, ID_PREFIXES.EMPLOYEE)
    return {
      name: 'N/A',
      employeeId,
      position: 'N/A',
      formatted: `N/A (${employeeId})`,
    }
  }

  const name = user.full_name?.trim() || 'N/A'
  const employeeId = user.short_code?.trim() || formatId(user.id || cleanId, ID_PREFIXES.EMPLOYEE)
  const position = formatUserRoleLabel(user.role, user.designation ?? user.position)

  return {
    name,
    employeeId,
    position,
    formatted: `${name} (${employeeId}) · ${position}`,
  }
}

export function formatUserAttribution(
  userId: string | null | undefined,
  usersById: ReadonlyMap<string, AttributionUser>,
  missingFallback: 'N/A' | 'Pending' = 'N/A',
): string {
  return getUserAttributionParts(userId, usersById, missingFallback).formatted
}
