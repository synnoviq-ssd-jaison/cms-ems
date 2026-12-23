import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/modules/notifications/services/notifications.service'

const mockLimit = vi.fn()
const mockRpc = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: (...args: unknown[]) => mockLimit(...args),
        }),
      }),
    }),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}))

describe('notifications service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockLimit.mockResolvedValue({
      data: [
        {
          id: 'notif-1',
          recipient_id: 'emp-a',
          actor_id: 'dir-1',
          event_type: 'task_assigned',
          entity_type: 'task',
          entity_id: 'task-1',
          title: 'New Task Assigned',
          description: 'You were assigned task: Build API',
          link_path: '/my-tasks',
          is_read: false,
          read_at: null,
          created_at: '2026-12-19T10:00:00Z',
        },
      ],
      error: null,
    })
    mockRpc.mockResolvedValue({ error: null })
  })

  it('lists recipient notifications and marks individual / all notifications read via RPC', async () => {
    const items = await listMyNotifications(30)
    expect(items).toHaveLength(1)
    expect(items[0].recipient_id).toBe('emp-a')

    await markNotificationRead('notif-1')
    expect(mockRpc).toHaveBeenCalledWith('mark_notification_read', {
      p_notification_id: 'notif-1',
    })

    await markAllNotificationsRead()
    expect(mockRpc).toHaveBeenCalledWith('mark_all_notifications_read')
  })

  it('returns empty list gracefully if migration 006 is not yet applied', async () => {
    mockLimit.mockResolvedValueOnce({
      data: null,
      error: { message: 'relation "public.notifications" does not exist' },
    })
    expect(await listMyNotifications()).toEqual([])
  })
})
