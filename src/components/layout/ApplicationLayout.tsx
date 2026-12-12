import { useCallback, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { TopNavbar } from '@/components/layout/TopNavbar'
import { ContextDrawer } from '@/components/layout/ContextDrawer'
import {
  LayoutContext,
  type ContextDrawerPayload,
} from '@/components/layout/layout-context'

export function ApplicationLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [drawerPayload, setDrawerPayload] = useState<ContextDrawerPayload | null>(
    null,
  )

  const openDrawer = useCallback((payload: ContextDrawerPayload) => {
    setDrawerPayload(payload)
    setIsDrawerOpen(true)
  }, [])

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false)
  }, [])

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev)
  }, [])

  const contextValue = useMemo(
    () => ({
      isDrawerOpen,
      drawerPayload,
      openDrawer,
      closeDrawer,
      toggleDrawer,
    }),
    [isDrawerOpen, drawerPayload, openDrawer, closeDrawer, toggleDrawer],
  )

  return (
    <LayoutContext.Provider value={contextValue}>
      <div className="flex min-h-screen bg-background text-foreground">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopNavbar onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />

          <div className="flex flex-1 items-start">
            <main
              id="main-content"
              className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8"
            >
              <div className="mx-auto max-w-6xl">
                <Outlet />
              </div>
            </main>

            <ContextDrawer />
          </div>
        </div>
      </div>
    </LayoutContext.Provider>
  )
}
