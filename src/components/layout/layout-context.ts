import { createContext, useContext } from 'react'
import type * as React from 'react'

export interface ContextDrawerPayload {
  title: string
  subtitle?: string
  content: React.ReactNode
}

export interface LayoutContextValue {
  isDrawerOpen: boolean
  drawerPayload: ContextDrawerPayload | null
  openDrawer: (payload: ContextDrawerPayload) => void
  closeDrawer: () => void
  toggleDrawer: () => void
}

export const LayoutContext = createContext<LayoutContextValue | null>(null)

export function useLayoutContext(): LayoutContextValue {
  const context = useContext(LayoutContext)
  if (!context) {
    throw new Error('useLayoutContext must be used within ApplicationLayout.')
  }
  return context
}
