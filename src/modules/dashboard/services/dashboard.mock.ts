import type {
  ActivityItem,
  AppNotification,
  BlockerItem,
  DashboardSummaryMetric,
  ReminderItem,
} from '@/modules/dashboard/types/dashboard.types'

/**
 * INTEGRATION BOUNDARY — SYNTHETIC MOCK DATA ONLY
 * ---------------------------------------------------------------------------
 * Operational sample figures for the Dashboard UI and TopNavbar notifications.
 * No live company metrics, financial figures, or Supabase queries are used.
 */

export const MOCK_DASHBOARD_METRICS: readonly DashboardSummaryMetric[] = [
  {
    id: 'active-projects',
    title: 'Active Projects',
    value: '14',
    subtitle: '3 onboarding · 11 in delivery (sample)',
    tone: 'info',
  },
  {
    id: 'pending-tasks',
    title: 'Pending Tasks',
    value: '38',
    subtitle: '9 due within 48 hours (sample)',
    tone: 'warning',
  },
  {
    id: 'completed-tasks',
    title: 'Completed Tasks',
    value: '126',
    subtitle: '24 completed this week (sample)',
    tone: 'success',
  },
  {
    id: 'employee-availability',
    title: 'Employee Availability',
    value: '84%',
    subtitle: '21 of 25 staff available today (sample)',
    tone: 'default',
  },
]

export const MOCK_RECENT_ACTIVITIES: readonly ActivityItem[] = [
  {
    id: 'ACT-1',
    actor: 'Maya Lin',
    action: 'Updated lead stage to Proposal for',
    target: 'Bluepeak Energy Co.',
    timestamp: '25 mins ago',
    module: 'CRM',
  },
  {
    id: 'ACT-2',
    actor: 'Liam Carter',
    action: 'Logged onboarding checklist for',
    target: 'Vanguard Civic Partners',
    timestamp: '2 hours ago',
    module: 'Projects',
  },
  {
    id: 'ACT-3',
    actor: 'Elena Rossi',
    action: 'Completed sprint review items for',
    target: 'Crestline Manufacturing',
    timestamp: 'Yesterday at 16:40',
    module: 'Tasks',
  },
  {
    id: 'ACT-4',
    actor: 'Priya Nair',
    action: 'Flagged schedule adjustment request on',
    target: 'Harborview Health Systems',
    timestamp: 'Yesterday at 11:15',
    module: 'CRM',
  },
]

export const MOCK_BLOCKERS: readonly BlockerItem[] = [
  {
    id: 'BLK-1',
    title: 'Awaiting stakeholder sign-off on workspace roles',
    owner: 'Liam Carter',
    project: 'Vanguard Onboarding',
    severity: 'High',
    reportedAt: 'Dec 11, 2026',
  },
  {
    id: 'BLK-2',
    title: 'Revised phase 2 delivery schedule pending review',
    owner: 'Maya Lin',
    project: 'Harborview Portal',
    severity: 'Medium',
    reportedAt: 'Dec 10, 2026',
  },
  {
    id: 'BLK-3',
    title: 'Sample data mapping template needs QA verification',
    owner: 'Elena Rossi',
    project: 'Crestline Rollout',
    severity: 'Low',
    reportedAt: 'Dec 09, 2026',
  },
]

export const INITIAL_MOCK_REMINDERS: readonly ReminderItem[] = [
  {
    id: 'REM-1',
    title: 'Follow up with Bluepeak Energy Co. on draft timeline',
    dueLabel: 'Dec 14, 2026',
    category: 'Follow-up',
    completed: false,
  },
  {
    id: 'REM-2',
    title: 'Prepare Northwind Logistics quarterly operational summary',
    dueLabel: 'Dec 15, 2026',
    category: 'Review',
    completed: false,
  },
  {
    id: 'REM-3',
    title: 'Confirm January onboarding availability with delivery leads',
    dueLabel: 'Dec 17, 2026',
    category: 'Operations',
    completed: true,
  },
]

export const INITIAL_MOCK_NOTIFICATIONS: readonly AppNotification[] = [
  {
    id: 'NTF-1',
    title: 'Lead follow-up due soon',
    detail: 'Bluepeak Energy Co. has a scheduled follow-up on Dec 14.',
    timeAgo: '20m ago',
    read: false,
  },
  {
    id: 'NTF-2',
    title: 'Client status marked At Risk',
    detail: 'Harborview Health Systems requested a revised delivery date.',
    timeAgo: '3h ago',
    read: false,
  },
  {
    id: 'NTF-3',
    title: 'Weekly operational digest ready (sample)',
    detail: '24 sample tasks marked completed across active engagements.',
    timeAgo: '1d ago',
    read: true,
  },
]
