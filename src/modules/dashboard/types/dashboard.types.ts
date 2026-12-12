export type DashboardMetricTone = 'default' | 'success' | 'warning' | 'info'

export interface DashboardSummaryMetric {
  id: 'active-projects' | 'pending-tasks' | 'completed-tasks' | 'employee-availability'
  title: string
  value: string
  subtitle: string
  tone: DashboardMetricTone
}

export interface ActivityItem {
  id: string
  actor: string
  action: string
  target: string
  timestamp: string
  module: 'CRM' | 'Projects' | 'Tasks' | 'Directory'
}

export interface BlockerItem {
  id: string
  title: string
  owner: string
  project: string
  severity: 'High' | 'Medium' | 'Low'
  reportedAt: string
}

export interface ReminderItem {
  id: string
  title: string
  dueLabel: string
  category: 'Follow-up' | 'Review' | 'Operations'
  completed: boolean
}

export interface AppNotification {
  id: string
  title: string
  detail: string
  timeAgo: string
  read: boolean
}
