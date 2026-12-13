import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  Target,
  TrendingUp,
  XCircle,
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
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingState } from '@/components/shared/LoadingState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { SummaryCard } from '@/components/shared/SummaryCard'
import { useCrmStore } from '@/modules/crm/hooks/crm-context'
import { LEAD_STAGE_OPTIONS } from '@/modules/crm/services/crm.mock'
import type { CrmDashboardStats } from '@/modules/crm/types/crm.types'
import {
  classifyFollowUpDate,
  getLocalTodayIsoDate,
} from '@/modules/crm/utils/date.utils'

export function CrmDashboardSection() {
  const { leads } = useCrmStore()
  const [isRefreshing, setIsRefreshing] = useState(false)

  const stats = useMemo<CrmDashboardStats>(() => {
    const todayIso = getLocalTodayIsoDate()
    const active = leads.filter(
      (lead) =>
        lead.stage !== 'Won' &&
        lead.stage !== 'Lost' &&
        lead.status !== 'Closed',
    )
    const won = leads.filter((lead) => lead.stage === 'Won')
    const lost = leads.filter((lead) => lead.stage === 'Lost')

    let pendingFollowUps = 0
    let overdueFollowUps = 0
    for (const lead of active) {
      const bucket = classifyFollowUpDate(lead.followUpDate, todayIso)
      if (bucket === 'overdue') {
        overdueFollowUps += 1
      } else {
        pendingFollowUps += 1
      }
    }

    const pipelineByStage = LEAD_STAGE_OPTIONS.map((stage) => ({
      stage,
      count: leads.filter((lead) => lead.stage === stage).length,
    }))

    return {
      totalLeads: leads.length,
      activeLeads: active.length,
      wonLeads: won.length,
      lostLeads: lost.length,
      pendingFollowUps,
      overdueFollowUps,
      pipelineByStage,
    }
  }, [leads])

  const handleRefresh = async () => {
    if (isRefreshing) return
    setIsRefreshing(true)
    await new Promise((resolve) => setTimeout(resolve, 250))
    setIsRefreshing(false)
  }

  if (isRefreshing) {
    return <LoadingState label="Recalculating CRM summary..." rows={4} />
  }

  if (leads.length === 0) {
    return (
      <EmptyState
        icon={<Target className="size-5" />}
        title="No CRM lead records loaded"
        description="Add leads in the Leads Pipeline tab to calculate summary metrics."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div
        role="note"
        className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <span className="font-medium text-foreground">
            Computed from Local Synthetic Records:
          </span>{' '}
          All counts and stage totals below are derived live from the currently
          loaded CRM leads in browser state.
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleRefresh}>
          <RefreshCw aria-hidden="true" className="size-3.5" />
          <span>Recalculate</span>
        </Button>
      </div>

      <section aria-label="CRM summary metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <SummaryCard
            title="Total Leads"
            value={stats.totalLeads}
            subtitle="All synthetic lead records"
            icon={<Target className="size-5" />}
          />
          <SummaryCard
            title="Active Leads"
            value={stats.activeLeads}
            subtitle="Open pipeline (excludes Won, Lost, Closed)"
            tone="info"
            icon={<TrendingUp className="size-5" />}
          />
          <SummaryCard
            title="Won Leads"
            value={stats.wonLeads}
            subtitle="Stage marked Won"
            tone="success"
            icon={<CheckCircle2 className="size-5" />}
          />
          <SummaryCard
            title="Lost Leads"
            value={stats.lostLeads}
            subtitle="Stage marked Lost"
            icon={<XCircle className="size-5" />}
          />
          <SummaryCard
            title="Pending Follow-ups"
            value={stats.pendingFollowUps}
            subtitle="Active leads due today or upcoming"
            tone="warning"
            icon={<CalendarClock className="size-5" />}
          />
          <SummaryCard
            title="Overdue Follow-ups"
            value={stats.overdueFollowUps}
            subtitle="Active leads past scheduled follow-up date"
            tone="warning"
            icon={<AlertTriangle className="size-5" />}
          />
        </div>
      </section>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>Pipeline Summary by Stage</CardTitle>
            <CardDescription>
              Grouped across approved lead stages (New, Contacted, Qualified,
              Proposal, Won, Lost)
            </CardDescription>
          </div>
          <Badge variant="outline">Local Synthetic Totals</Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          {stats.pipelineByStage.map(({ stage, count }) => {
            const pct =
              stats.totalLeads > 0
                ? Math.round((count / stats.totalLeads) * 100)
                : 0
            return (
              <div key={stage} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <StatusBadge label={stage} />
                  <span className="font-medium text-foreground tabular-nums">
                    {count} ({pct}%)
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
