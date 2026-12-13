import { useMemo } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react'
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
import {
  LEAD_STAGE_LABELS,
  LEAD_STAGE_OPTIONS,
} from '@/modules/crm/constants/crm.constants'
import { useLeads } from '@/modules/crm/hooks/useLeads'
import { getFollowUpBuckets } from '@/modules/crm/services/followups.service'

export function CrmDashboardSection() {
  const leadsQuery = useLeads()

  const stats = useMemo(() => {
    const leads = leadsQuery.data ?? []
    const active = leads.filter(
      (lead) => lead.stage !== 'won' && lead.stage !== 'lost',
    )
    const won = leads.filter((lead) => lead.stage === 'won')
    const lost = leads.filter((lead) => lead.stage === 'lost')
    const followUps = getFollowUpBuckets(leads)

    const pipelineByStage = LEAD_STAGE_OPTIONS.map((stage) => ({
      stage,
      label: LEAD_STAGE_LABELS[stage],
      count: leads.filter((lead) => lead.stage === stage).length,
    }))

    return {
      totalLeads: leads.length,
      activeLeads: active.length,
      wonLeads: won.length,
      lostLeads: lost.length,
      pendingFollowUps: followUps.counts.today + followUps.counts.upcoming,
      overdueFollowUps: followUps.counts.overdue,
      pipelineByStage,
    }
  }, [leadsQuery.data])

  if (leadsQuery.isLoading) {
    return <LoadingState label="Loading CRM summary..." rows={4} />
  }

  if (leadsQuery.isError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
      >
        <div className="flex items-center gap-2">
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          <span>
            {leadsQuery.error instanceof Error
              ? leadsQuery.error.message
              : 'Failed to load CRM summary.'}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void leadsQuery.refetch()}
        >
          Retry
        </Button>
      </div>
    )
  }

  if (stats.totalLeads === 0) {
    return (
      <EmptyState
        icon={<Target className="size-5" />}
        title="No CRM lead records"
        description="Add leads in the Leads Pipeline tab to view CRM summary metrics."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Metrics calculated from authorized CRM lead records.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={leadsQuery.isFetching}
          onClick={() => void leadsQuery.refetch()}
        >
          <RefreshCw
            aria-hidden="true"
            className={leadsQuery.isFetching ? 'size-3.5 animate-spin' : 'size-3.5'}
          />
          <span>Refresh</span>
        </Button>
      </div>

      <section aria-label="CRM summary metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <SummaryCard
            title="Total Leads"
            value={stats.totalLeads}
            subtitle="Active and closed leads"
            icon={<Target className="size-5" />}
          />
          <SummaryCard
            title="Active Leads"
            value={stats.activeLeads}
            subtitle="Open pipeline (excludes Won and Lost)"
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
            subtitle="Open leads due today or upcoming"
            tone="warning"
            icon={<CalendarClock className="size-5" />}
          />
          <SummaryCard
            title="Overdue Follow-ups"
            value={stats.overdueFollowUps}
            subtitle="Open leads past scheduled follow-up date"
            tone="warning"
            icon={<AlertTriangle className="size-5" />}
          />
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Pipeline Summary by Stage</CardTitle>
          <CardDescription>
            Grouped across approved lead stages (New, Contacted, Qualified,
            Proposal, Won, Lost)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {stats.pipelineByStage.map(({ stage, label, count }) => {
            const pct =
              stats.totalLeads > 0
                ? Math.round((count / stats.totalLeads) * 100)
                : 0
            return (
              <div key={stage} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <StatusBadge label={label} />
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
