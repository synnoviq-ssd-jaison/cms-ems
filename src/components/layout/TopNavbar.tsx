import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  PanelRight,
  PanelRightClose,
  Search,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLayoutContext } from '@/components/layout/layout-context'
import { AttendanceNavbarIndicator } from '@/modules/attendance'
import { useAuth } from '@/modules/auth'
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useMyNotifications,
} from '@/modules/notifications/hooks/useNotifications'
import type { NotificationRecord } from '@/modules/notifications/services/notifications.service'
import { cn } from '@/lib/utils'

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/director': 'Director Dashboard',
  '/system-manager': 'System Manager Dashboard',
  '/dept-lead': 'Department Lead Dashboard',
  '/employee': 'Employee Dashboard',
  '/clients': 'Clients',
  '/leads': 'Leads',
  '/projects': 'Projects',
  '/tasks': 'Tasks',
  '/my-tasks': 'My Tasks',
  '/my-time-logs': 'My Time Logs',
  '/time-logs': 'Time Logs',
  '/my-commercial-submissions': 'My Commercial Submissions',
  '/reports': 'Reports',
  '/employees': 'Employee Directory',
  '/leaves': 'Leave Management',
  '/leave-approvals': 'Leave Approvals',
  '/director/users': 'User Management',
  '/director/finance': 'Finance Management',
  '/director/commercial-submissions': 'Commercial Submissions Review',
}

export interface TopNavbarProps {
  onOpenMobileSidebar: () => void
}

export function TopNavbar({ onOpenMobileSidebar }: TopNavbarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { isDrawerOpen, toggleDrawer } = useLayoutContext()

  const [quickSearch, setQuickSearch] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const { user, signOut } = useAuth()
  const [profileOpen, setProfileOpen] = useState(false)
  const notificationsQuery = useMyNotifications()
  const markReadMutation = useMarkNotificationReadMutation()
  const markAllReadMutation = useMarkAllNotificationsReadMutation()
  const notifications = notificationsQuery.data ?? []

  const notificationsRef = useRef<HTMLDivElement | null>(null)
  const profileRef = useRef<HTMLDivElement | null>(null)

  const pageTitle =
    ROUTE_TITLES[location.pathname] ??
    (/^\/employees\/[^/]+\/leaves$/.test(location.pathname)
      ? 'Employee Leave History'
      : location.pathname.startsWith('/employees/')
        ? 'Employee Profile'
        : location.pathname.startsWith('/projects/')
          ? 'Project Details'
          : location.pathname.startsWith('/tasks/')
            ? 'Task Details'
            : 'Workspace')
  const unreadCount = notifications.filter((item) => !item.is_read).length

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(target)
      ) {
        setNotificationsOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false)
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const handleQuickSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = quickSearch.trim()
    const targetPath = location.pathname === '/leads' ? '/leads' : '/clients'
    if (trimmed) {
      navigate(`${targetPath}?q=${encodeURIComponent(trimmed)}`)
    } else {
      navigate(targetPath)
    }
  }

  const markAllRead = () => {
    void markAllReadMutation.mutateAsync()
  }

  const handleNotificationClick = (item: NotificationRecord) => {
    if (!item.is_read) {
      void markReadMutation.mutateAsync(item.id)
    }
    setNotificationsOpen(false)
    if (item.link_path) {
      navigate(item.link_path)
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <Menu className="size-4" />
        </Button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <span className="hidden font-medium text-muted-foreground sm:inline">
            CMS &amp; EMS
          </span>
          <ChevronRight
            aria-hidden="true"
            className="hidden size-3.5 text-muted-foreground sm:inline"
          />
          <span className="truncate font-semibold text-foreground">{pageTitle}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <form
          onSubmit={handleQuickSearchSubmit}
          className="relative hidden md:block"
          role="search"
          aria-label="Quick CRM search"
        >
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={quickSearch}
            onChange={(event) => setQuickSearch(event.target.value)}
            placeholder={
              location.pathname === '/leads'
                ? 'Search leads...'
                : 'Search clients...'
            }
            aria-label="Quick search CRM"
            className="h-8 w-52 pl-8 text-xs lg:w-64"
          />
        </form>

        <AttendanceNavbarIndicator />

        {/* Notifications dropdown */}
        <div ref={notificationsRef} className="relative">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setNotificationsOpen((prev) => !prev)
              setProfileOpen(false)
            }}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notificationsOpen}
            aria-haspopup="menu"
            className="relative"
          >
            <Bell className="size-4" />
            {unreadCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </Button>

          {notificationsOpen ? (
            <div
              role="menu"
              aria-label="Notifications"
              className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div>
                  <p className="text-xs font-semibold">Notifications</p>
                  <p className="text-[11px] text-muted-foreground">
                    {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                  </p>
                </div>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    disabled={markAllReadMutation.isPending}
                    onClick={markAllRead}
                    className="rounded-sm text-[11px] font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                  >
                    Mark all read
                  </button>
                ) : null}
              </div>
              {notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No notifications yet.
                </p>
              ) : (
                <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNotificationClick(item)}
                        className={cn(
                          'w-full rounded-lg border border-border/70 p-2.5 text-left text-xs transition-colors hover:bg-muted/70',
                          item.is_read ? 'bg-background' : 'bg-muted/50',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-foreground">{item.title}</p>
                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {new Date(item.created_at).toLocaleDateString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {/* Context drawer toggle */}
        <Button
          type="button"
          variant={isDrawerOpen ? 'secondary' : 'ghost'}
          size="icon"
          onClick={toggleDrawer}
          aria-label={isDrawerOpen ? 'Close context drawer' : 'Open context drawer'}
          aria-expanded={isDrawerOpen}
          title={isDrawerOpen ? 'Close context drawer' : 'Open context drawer'}
        >
          {isDrawerOpen ? (
            <PanelRightClose className="size-4" />
          ) : (
            <PanelRight className="size-4" />
          )}
        </Button>

        {/* Profile menu */}
        <div ref={profileRef} className="relative">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setProfileOpen((prev) => !prev)
              setNotificationsOpen(false)
            }}
            aria-label="Account menu"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            className="gap-2"
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-foreground">
              <User aria-hidden="true" className="size-3.5" />
            </span>
            <span className="hidden text-xs sm:inline">{user?.full_name ?? 'Account'}</span>
          </Button>

          {profileOpen ? (
            <div
              role="menu"
              aria-label="Account menu"
              className="absolute right-0 mt-2 w-64 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg"
            >
              <div className="border-b border-border pb-2.5">
                <p className="text-xs font-semibold">{user?.full_name ?? 'Authenticated User'}</p>
                <p className="text-[11px] text-muted-foreground">{user?.email ?? ''}</p>
                {user?.role ? (
                  <p className="mt-0.5 text-[11px] capitalize text-muted-foreground">
                    {user.role.replace('_', ' ')}
                  </p>
                ) : null}
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    setProfileOpen(false)
                    await signOut()
                    navigate('/login', { replace: true })
                  }}
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <LogOut aria-hidden="true" className="size-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
