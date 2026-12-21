import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { queryClient } from '@/lib/query-client'
import {
  getCurrentAuthenticatedUser,
  logout as logoutService,
} from '@/modules/auth/services/auth.service'
import type { AuthSession, AuthState, UserProfile } from '@/modules/auth/types/auth.types'
import { getDashboardPathForRole } from '@/modules/auth/utils/role-redirect'
import { clearEmailFailureBannerDismissals } from '@/modules/auth/utils/session-expiry'

export interface AuthContextValue extends AuthState {
  refreshAuth: () => Promise<void>
  setAuthenticatedUser: (user: UserProfile, session: AuthSession) => void
  signOut: () => Promise<void>
  getDashboardPath: () => string
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [session, setSession] = useState<AuthSession | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshAuth = useCallback(async () => {
    setIsLoading(true)
    try {
      const result = await getCurrentAuthenticatedUser()
      if (result) {
        setUser(result.user)
        setSession(result.session)
      } else {
        clearEmailFailureBannerDismissals()
        queryClient.clear()
        setUser(null)
        setSession(null)
      }
    } catch {
      clearEmailFailureBannerDismissals()
      queryClient.clear()
      setUser(null)
      setSession(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshAuth()
  }, [refreshAuth])

  const setAuthenticatedUser = useCallback((nextUser: UserProfile, nextSession: AuthSession) => {
    setUser(nextUser)
    setSession(nextSession)
  }, [])

  const signOut = useCallback(async () => {
    await logoutService()
    clearEmailFailureBannerDismissals()
    queryClient.clear()
    setUser(null)
    setSession(null)
  }, [])

  const getDashboardPath = useCallback(() => {
    if (!user) {
      return '/login'
    }
    return getDashboardPathForRole(user.role)
  }, [user])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      isAuthenticated: Boolean(user && session),
      isLoading,
      refreshAuth,
      setAuthenticatedUser,
      signOut,
      getDashboardPath,
    }),
    [user, session, isLoading, refreshAuth, setAuthenticatedUser, signOut, getDashboardPath],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
