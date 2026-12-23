import { supabase } from '@/lib/supabase'

export interface NotificationRecord {
  id: string
  recipient_id: string
  actor_id: string | null
  event_type: string
  entity_type: string
  entity_id: string | null
  title: string
  description: string
  link_path: string | null
  is_read: boolean
  read_at: string | null
  created_at: string
}

export class NotificationsModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'NotificationsModuleError'
    this.code = code
  }
}

function isMissingNotificationsRelation(message: string): boolean {
  return (
    message.includes('notifications') &&
    (message.includes('does not exist') || message.includes('schema cache'))
  )
}

export async function listMyNotifications(limit: number = 30): Promise<NotificationRecord[]> {
  const { data, error } = await supabase
    .from('notifications' as never)
    .select(
      'id, recipient_id, actor_id, event_type, entity_type, entity_id, title, description, link_path, is_read, read_at, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    if (isMissingNotificationsRelation(error.message)) {
      return []
    }
    throw new NotificationsModuleError('FETCH_FAILED', error.message)
  }

  return (data ?? []) as unknown as NotificationRecord[]
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.rpc('mark_notification_read' as never, {
    p_notification_id: id,
  } as never)

  if (error && !isMissingNotificationsRelation(error.message)) {
    throw new NotificationsModuleError('UPDATE_FAILED', error.message)
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await supabase.rpc('mark_all_notifications_read' as never)

  if (error && !isMissingNotificationsRelation(error.message)) {
    throw new NotificationsModuleError('UPDATE_FAILED', error.message)
  }
}
