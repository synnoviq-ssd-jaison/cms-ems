import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Building2,
  ChevronDown,
  LogOut,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { queryClient } from '@/lib/query-client'
import {
  getNavEntriesForRole,
  isPathInNavGroup,
} from '@/components/layout/navigation'
import { useAuth } from '@/modules/auth'

export interface SidebarProps {
  mobileOpen: boolean
  onMobileClose: () => void
}

function SidebarNavContent({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, signOut } = useAuth()
  const navEntries = getNavEntriesForRole(user?.role, user?.is_active, user?.id)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  const toggleGroup = (groupId: string, currentlyExpanded: boolean) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !currentlyExpanded,
    }))
  }

  const handleLogout = async () => {
    if (isLoggingOut) {
      return
    }
    setLogoutError(null)
    setIsLoggingOut(true)
    try {
      await signOut()
      queryClient.clear()
      onNavigate?.()
      navigate('/login', { replace: true })
    } catch (err) {
      setLogoutError(err instanceof Error ? err.message : 'Unable to sign out.')
    } finally {
      setIsLoggingOut(false)
    }
  }
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Building2 aria-hidden="true" className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight">CMS &amp; EMS</p>
          <p className="truncate text-[11px] text-muted-foreground">
            Operations Suite
          </p>
        </div>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          Workspace
        </p>
        {navEntries.map((entry) => {
          if (entry.type === 'item') {
            const Icon = entry.icon
            return (
              <NavLink
                key={entry.to}
                to={entry.to}
                end={entry.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                  )
                }
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span className="truncate">{entry.label}</span>
              </NavLink>
            )
          }

          const GroupIcon = entry.icon
          const isGroupActive = isPathInNavGroup(location.pathname, entry)
          const isExpanded = expandedGroups[entry.id] ?? isGroupActive

          return (
            <div key={entry.id} className="space-y-0.5">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleGroup(entry.id, isExpanded)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                  isGroupActive
                    ? 'bg-sidebar-accent/60 text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <GroupIcon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{entry.label}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'size-3.5 shrink-0 transition-transform duration-150',
                    isExpanded && 'rotate-180',
                  )}
                />
              </button>

              {isExpanded ? (
                <div className="ml-4 space-y-0.5 border-l border-sidebar-border pl-2.5">
                  {entry.items.map((item) => {
                    const ChildIcon = item.icon
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        onClick={onNavigate}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                            isActive
                              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                              : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                          )
                        }
                      >
                        <ChildIcon aria-hidden="true" className="size-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    )
                  })}
                </div>
              ) : null}
            </div>
          )
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        {logoutError ? (
          <p className="mb-2 text-xs text-destructive">{logoutError}</p>
        ) : null}
        <button
          type="button"
          disabled={isLoggingOut}
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none disabled:opacity-50"
        >
          <LogOut aria-hidden="true" className="size-3.5" />
          <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
        </button>
      </div>
    </div>
  )
}

export function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onMobileClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, onMobileClose])

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarNavContent />
        </div>
      </aside>

      {/* Mobile & tablet slide-over sidebar */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-[1px]"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-64 max-w-[80vw] flex-col border-r border-sidebar-border bg-sidebar shadow-xl">
            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-4" />
            </button>
            <SidebarNavContent onNavigate={onMobileClose} />
          </div>
        </div>
      ) : null}
    </>
  )
}
