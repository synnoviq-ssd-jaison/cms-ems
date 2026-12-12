import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  RotateCcw,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageHeader } from '@/components/shared/PageHeader'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { EmptyState } from '@/components/shared/EmptyState'
import { useLayoutContext } from '@/components/layout/layout-context'
import {
  INITIAL_MOCK_REMINDERS,
  MOCK_BLOCKERS,
  MOCK_DASHBOARD_METRICS,
  MOCK_RECENT_ACTIVITIES,
} from '@/modules/dashboard/services/dashboard.mock'
import type {
  BlockerItem,
  DashboardSummaryMetric,
  ReminderItem,
} from '@/modules/dashboard/types/dashboard.types'
import { cn } from '@/lib/utils'

const METRIC_ICONS: Record<DashboardSummaryMetric['id'], typeof FolderKanban> = {
  'active-projects': FolderKanban,
  'pending-tasks': ClipboardList,
  'completed-tasks': CheckCircle2,
  'employee-availability': Users,
}

export function DashboardPage() {
  const { openDrawer } = useLayoutContext()
  const [reminders, setReminders] = useState<ReminderItem[]>(() => [
    ...INITIAL_MOCK_REMINDERS,
  ])
  const [showAllReminders, setShowAllReminders] = useState(true)

  const visibleReminders = showAllReminders
    ? reminders
    : reminders.filter((item) => !item.completed)

  const toggleReminder = (id: string) => {
    setReminders((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    )
  }

  const clearCompletedReminders = () => {
    setReminders((prev) => prev.filter((item) => !item.completed))
  }

  const restoreSampleReminders = () => {
    setReminders([...INITIAL_MOCK_REMINDERS])
    setShowAllReminders(true)
  }

  const inspectBlocker = (blocker: BlockerItem) => {
    openDrawer({
      title: blocker.project,
      subtitle: `Synthetic blocker · ${blocker.reportedAt}`,
      content: (
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Severity
            </span>
            <StatusBadge label={blocker.severity} />
          </div>
          <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
            <p className="text-xs font-medium text-muted-foreground">Summary</p>
            <p className="text-sm font-medium text-foreground">{blocker.title}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-border p-3">
              <p className="text-muted-foreground">Owner</p>
              <p className="mt-1 font-medium text-foreground">{blocker.owner}</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-muted-foreground">Reported</p>
              <p className="mt-1 font-medium text-foreground">
                {blocker.reportedAt}
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Sample blocker record for UI demonstration. Project workflow actions
            will connect once the Projects module is integrated.
          </p>
        </div>
      ),
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Dashboard"
        description="Overview of active work, delivery blockers, and CRM follow-ups."
        badge={<Badge variant="warning">Synthetic Sample Data</Badge>}
        actions={
          <>
            <Link
              to="/clients"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span>Clients</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
            <Link
              to="/leads"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span>Manage Leads</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </>
        }
      />

      {/* Synthetic data boundary banner */}
      <div
        role="note"
        className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
      >
        <span className="font-medium text-foreground">Preview Notice:</span> Metrics
        and activity below use synthetic sample data for layout verification and do not
        reflect live company operations.
      </div>

      {/* Summary Cards Grid */}
      <section aria-label="Operational summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {MOCK_DASHBOARD_METRICS.map((metric) => {
            const Icon = METRIC_ICONS[metric.id]
            return (
              <SummaryCard
                key={metric.id}
                title={metric.title}
                value={metric.value}
                subtitle={metric.subtitle}
                tone={metric.tone}
                icon={<Icon className="size-5" />}
              />
            )
          })}
        </div>
      </section>

      {/* Main Dashboard Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Activity */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Activity aria-hidden="true" className="size-4 text-muted-foreground" />
                <span>Recent Activity</span>
              </CardTitle>
              <CardDescription>
                Sample updates across CRM, Projects, and Tasks
              </CardDescription>
            </div>
            <Badge variant="outline">Sample Feed</Badge>
          </CardHeader>
          <CardContent>
            {MOCK_RECENT_ACTIVITIES.length === 0 ? (
              <EmptyState
                title="No recent activity"
                description="Activity items will appear here once operations begin."
              />
            ) : (
              <ul className="divide-y divide-border">
                {MOCK_RECENT_ACTIVITIES.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 text-sm">
                      <span className="font-medium text-foreground">
                        {item.actor}
                      </span>{' '}
                      <span className="text-muted-foreground">{item.action}</span>{' '}
                      <span className="font-medium text-foreground">
                        {item.target}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="secondary">{item.module}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {item.timestamp}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Blockers */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              <span>Blockers</span>
            </CardTitle>
            <CardDescription>
              Select a sample blocker to inspect details in the context drawer
            </CardDescription>
          </CardHeader>
          <CardContent>
            {MOCK_BLOCKERS.length === 0 ? (
              <EmptyState
                title="No active blockers"
                description="All monitored sample deliveries are currently unblocked."
              />
            ) : (
              <ul className="space-y-2.5">
                {MOCK_BLOCKERS.map((blocker) => (
                  <li key={blocker.id}>
                    <button
                      type="button"
                      onClick={() => inspectBlocker(blocker)}
                      className="w-full rounded-lg border border-border bg-background p-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">
                          {blocker.title}
                        </p>
                        <StatusBadge label={blocker.severity} />
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {blocker.project} · Owner: {blocker.owner}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Reminders */}
        <Card className="lg:col-span-12">
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <BellRing aria-hidden="true" className="size-4 text-muted-foreground" />
                <span>Reminders</span>
              </CardTitle>
              <CardDescription>
                Interactive local checklist of sample upcoming follow-ups and reviews
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAllReminders((prev) => !prev)}
              >
                {showAllReminders ? 'Hide completed' : 'Show all'}
              </Button>
              {reminders.some((item) => item.completed) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearCompletedReminders}
                >
                  Clear completed
                </Button>
              ) : null}
              {reminders.length < INITIAL_MOCK_REMINDERS.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={restoreSampleReminders}
                >
                  <RotateCcw aria-hidden="true" className="size-3.5" />
                  <span>Restore samples</span>
                </Button>
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            {visibleReminders.length === 0 ? (
              <EmptyState
                title="No reminders to display"
                description="All sample reminders are completed or cleared from this view."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={restoreSampleReminders}
                  >
                    Restore sample reminders
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {visibleReminders.map((reminder) => (
                  <li
                    key={reminder.id}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={reminder.completed}
                        onChange={() => toggleReminder(reminder.id)}
                        className="mt-0.5 size-4 rounded border-input accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <span
                        className={cn(
                          'text-sm',
                          reminder.completed
                            ? 'text-muted-foreground line-through'
                            : 'font-medium text-foreground',
                        )}
                      >
                        {reminder.title}
                      </span>
                    </label>
                    <div className="flex items-center gap-2 pl-7 sm:pl-0">
                      <Badge variant="outline">{reminder.category}</Badge>
                      <span className="text-xs text-muted-foreground">
                        Due {reminder.dueLabel}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
