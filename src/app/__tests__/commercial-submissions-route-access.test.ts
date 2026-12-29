import { isValidElement, type ReactElement } from 'react'
import type { RouteObject } from 'react-router-dom'
import { Navigate, Outlet } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserRole } from '@/modules/auth/types/auth.types'

const mockUseAuth = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    createBrowserRouter: (routes: RouteObject[]) => ({ routes }),
  }
})

vi.mock('@/modules/auth/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}))

import { router } from '@/app/router'
import { RoleGuard } from '@/modules/auth/components/RoleGuard'

function findRouteAncestors(
  routes: RouteObject[],
  targetPath: string,
  ancestors: RouteObject[] = [],
): { route: RouteObject; ancestors: RouteObject[] } | null {
  for (const route of routes) {
    if (route.path === targetPath) {
      return { route, ancestors }
    }
    if (route.children) {
      const match = findRouteAncestors(route.children, targetPath, [...ancestors, route])
      if (match) {
        return match
      }
    }
  }
  return null
}

function getAllowedRolesForPath(targetPath: string): readonly UserRole[] | null {
  const found = findRouteAncestors(router.routes, targetPath)
  if (!found) {
    return null
  }
  for (const ancestor of [...found.ancestors].reverse()) {
    if (isValidElement(ancestor.element) && ancestor.element.type === RoleGuard) {
      const props = ancestor.element.props as { allowedRoles: readonly UserRole[] }
      return props.allowedRoles
    }
  }
  return []
}

function invokeRoleGuard(
  role: UserRole,
  allowedRoles: readonly UserRole[],
  showPermissionDeclined = false,
): ReactElement | null {
  mockUseAuth.mockReturnValue({
    user: {
      id: 'user-1',
      email: `${role}@example.test`,
      full_name: `Test ${role}`,
      role,
      is_active: true,
      department: 'Engineering',
      daily_capacity_hrs: 8,
    },
    session: {
      userId: 'user-1',
      email: `${role}@example.test`,
      expiresAt: Date.now() + 3600_000,
    },
    isAuthenticated: true,
    isLoading: false,
  })

  return RoleGuard({ allowedRoles, showPermissionDeclined }) as ReactElement | null
}

describe('commercial submissions route guard and role isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('protects /my-commercial-submissions with RoleGuard for system_manager, dept_lead, and employee only', () => {
    const allowedRoles = getAllowedRolesForPath('my-commercial-submissions')
    expect(allowedRoles).toEqual(['system_manager', 'dept_lead', 'employee'])
    expect(allowedRoles).not.toContain('director')
  })

  it('keeps /director/commercial-submissions protected with RoleGuard for director only', () => {
    const allowedRoles = getAllowedRolesForPath('director/commercial-submissions')
    expect(allowedRoles).toEqual(['director'])
  })

  it('redirects director away from /my-commercial-submissions to /director via RoleGuard', () => {
    const allowedRoles = getAllowedRolesForPath('my-commercial-submissions')!
    const result = invokeRoleGuard('director', allowedRoles)

    expect(isValidElement(result)).toBe(true)
    expect(result?.type).toBe(Navigate)
    expect(result?.props).toMatchObject({
      to: '/director',
      replace: true,
    })
  })

  it.each(['system_manager', 'dept_lead', 'employee'] as const)(
    'allows %s access to /my-commercial-submissions via RoleGuard',
    (role) => {
      const allowedRoles = getAllowedRolesForPath('my-commercial-submissions')!
      const result = invokeRoleGuard(role, allowedRoles)

      expect(isValidElement(result)).toBe(true)
      expect(result?.type).toBe(Outlet)
    },
  )

  it('allows director access to /director/commercial-submissions via RoleGuard', () => {
    const allowedRoles = getAllowedRolesForPath('director/commercial-submissions')!
    const result = invokeRoleGuard('director', allowedRoles)

    expect(isValidElement(result)).toBe(true)
    expect(result?.type).toBe(Outlet)
  })

  it.each(['employee', 'dept_lead', 'system_manager'] as const)(
    'shows Permission Declined for %s on /director/finance instead of redirecting',
    (role) => {
      const allowedRoles = getAllowedRolesForPath('director/finance')!
      expect(allowedRoles).toEqual(['director'])

      const result = invokeRoleGuard(role, allowedRoles, true)
      expect(isValidElement(result)).toBe(true)
      expect(result?.type).toBe('main')
      expect(JSON.stringify(result)).toContain('Permission Declined')
    },
  )
})
