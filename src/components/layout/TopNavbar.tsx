import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Bell,
  CalendarCheck,
  CalendarPlus,
  CalendarX,
  ChevronRight,
  ClipboardList,
  ClockAlert,
  Coffee,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  PanelRight,
  PanelRightClose,
  PauseCircle,
  RefreshCw,
  Search,
  Target,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
import {
  formatNotificationTimestampIst,
  getNotificationDisplayMeta,
  resolveNotificationLinkPath,
  type NotificationIconName,
} from '@/modules/notifications/utils/notification-display'
import { cn } from '@/lib/utils'

function renderNotificationIcon(iconName: NotificationIconName) {
  const iconClass = 'size-3.5 shrink-0'
  switch (iconName) {
    case 'log-in':
      return <LogIn aria-hidden="true" className={iconClass} />
    case 'coffee':
      return <Coffee aria-hidden="true" className={iconClass} />
    case 'clock-alert':
      return <ClockAlert aria-hidden="true" className={iconClass} />
    case 'log-out':
      return <LogOut aria-hidden="true" className={iconClass} />
    case 'clipboard-list':
      return <ClipboardList aria-hidden="true" className={iconClass} />
    case 'target':
      return <Target aria-hidden="true" className={iconClass} />
    case 'calendar-plus':
      return <CalendarPlus aria-hidden="true" className={iconClass} />
    case 'calendar-check':
      return <CalendarCheck aria-hidden="true" className={iconClass} />
    case 'calendar-x':
      return <CalendarX aria-hidden="true" className={iconClass} />
    case 'pause-circle':
      return <PauseCircle aria-hidden="true" className={iconClass} />
    case 'bell':
    default:
      return <Bell aria-hidden="true" className={iconClass} />
  }
}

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
  '/director/attendance': 'Live Team Attendance',
  '/director/finance': 'Finance Management',
  '/director/commercial-submissions': 'Commercial Submissions Review',
  '/director/email-audit-logs': 'Email Audit Logs',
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
    const targetPath = resolveNotificationLinkPath(item.link_path, user)
    if (targetPath) {
      setNotificationsOpen(false)
      navigate(targetPath)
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
              className="absolute right-0 mt-2 w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold">Notifications</p>
                    {notificationsQuery.isFetching && !notificationsQuery.isLoading ? (
                      <Loader2
                        aria-label="Refreshing notifications"
                        className="size-3 animate-spin text-muted-foreground"
                      />
                    ) : null}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {notificationsQuery.isLoading
                      ? 'Loading notifications...'
                      : notificationsQuery.isError
                        ? 'Unable to load notifications'
                        : unreadCount > 0
                          ? `${unreadCount} unread`
                          : 'All caught up'}
                  </p>
                </div>
                {!notificationsQuery.isError && unreadCount > 0 ? (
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

              {notificationsQuery.isLoading ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground"
                >
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  <span>Loading notifications...</span>
                </div>
              ) : notificationsQuery.isError ? (
                <div
                  role="alert"
                  className="mt-2 space-y-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <p className="leading-relaxed">
                      {notificationsQuery.error instanceof Error
                        ? notificationsQuery.error.message
                        : 'Unable to load notifications right now.'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={notificationsQuery.isFetching}
                    onClick={() => void notificationsQuery.refetch()}
                  >
                    <RefreshCw aria-hidden="true" className="size-3.5" />
                    <span>Retry</span>
                  </Button>
                </div>
              ) : notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No notifications yet.
                </p>
              ) : (
                <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto pr-0.5">
                  {notifications.map((item) => {
                    const meta = getNotificationDisplayMeta(item.event_type)
                    const resolvedLink = resolveNotificationLinkPath(
                      item.link_path,
                      user,
                    )
                    const timestampLabel = formatNotificationTimestampIst(
                      item.created_at,
                    )

                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleNotificationClick(item)}
                          className={cn(
                            'w-full rounded-lg border p-2.5 text-left text-xs transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                            item.is_read
                              ? 'border-border/60 bg-background'
                              : 'border-border bg-muted/50',
                            meta.isOperationalDelay &&
                              !item.is_read &&
                              'border-amber-300/80 dark:border-amber-800/70',
                          )}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className={cn(
                                'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border',
                                meta.badgeVariant === 'destructive'
                                  ? 'border-destructive/20 bg-destructive/10 text-destructive'
                                  : meta.badgeVariant === 'warning'
                                    ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300'
                                    : meta.badgeVariant === 'success'
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                                      : meta.badgeVariant === 'info'
                                        ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300'
                                        : 'border-border bg-muted text-muted-foreground',
                              )}
                            >
                              {renderNotificationIcon(meta.icon)}
                            </span>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge
                                  variant={meta.badgeVariant}
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  {meta.category}
                                </Badge>
                                <span className="truncate text-[10px] font-medium text-muted-foreground">
                                  {meta.label}
                                </span>
                                {!item.is_read ? (
                                  <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium text-primary">
                                    <span
                                      aria-hidden="true"
                                      className="size-1.5 rounded-full bg-primary"
                                    />
                                    <span>Unread</span>
                                  </span>
                                ) : null}
                              </div>

                              <p className="font-medium break-words text-foreground">
                                {item.title || meta.label}
                              </p>

                              {item.description ? (
                                <p className="text-[11px] leading-relaxed break-words text-muted-foreground">
                                  {item.description}
                                </p>
                              ) : null}

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10px] text-muted-foreground">
                                <span className="tabular-nums">
                                  {timestampLabel}
                                </span>
                                {resolvedLink ? (
                                  <span className="inline-flex items-center gap-0.5 font-medium text-primary">
                                    <span>Open</span>
                                    <ChevronRight
                                      aria-hidden="true"
                                      className="size-3"
                                    />
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </button>
                      </li>
                    )
                  })}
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
