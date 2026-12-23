import { getKolkataTodayString } from '@/modules/reports/utils/reports.utils'
import type { EmailAuditRecord } from '@/modules/email-audit/types/email-audit.types'

/**
 * TEMPORARY SYNTHETIC DEMONSTRATION DATA ONLY.
 *
 * - Strictly fictional IDs, employee codes, payloads, and reserved
 *   `example.com` email addresses.
 * - Never sends emails and is never written to any database.
 * - Never enabled automatically in production builds.
 * - Record `aud-demo-008` (`delivery_status: 'retrying'`) is an explicit
 *   synthetic UI demonstration scenario; `'retrying'` is NOT a confirmed
 *   persisted backend enum.
 */
export const MOCK_EMAIL_AUDIT_DATA_SOURCE = 'mock_demo' as const

export function isMockEmailAuditEnabled(): boolean {
  return import.meta.env.DEV === true && import.meta.env.MODE !== 'production'
}

function shiftIstCalendarDate(baseIsoDate: string, deltaDays: number): string {
  const [year, month, day] = baseIsoDate.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays))
  const y = String(utc.getUTCFullYear())
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0')
  const d = String(utc.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function istIso(dateIst: string, hhmm: string): string {
  return `${dateIst}T${hhmm}:00+05:30`
}

const TODAY_IST = getKolkataTodayString()
const DAYS_AGO_1 = shiftIstCalendarDate(TODAY_IST, -1)
const DAYS_AGO_2 = shiftIstCalendarDate(TODAY_IST, -2)
const DAYS_AGO_3 = shiftIstCalendarDate(TODAY_IST, -3)
const DAYS_AGO_4 = shiftIstCalendarDate(TODAY_IST, -4)
const DAYS_AGO_6 = shiftIstCalendarDate(TODAY_IST, -6)
const DAYS_AGO_9 = shiftIstCalendarDate(TODAY_IST, -9)
const DAYS_AGO_12 = shiftIstCalendarDate(TODAY_IST, -12)
const DAYS_AGO_15 = shiftIstCalendarDate(TODAY_IST, -15)

const BASE_MOCK_EMAIL_AUDIT_RECORDS: readonly EmailAuditRecord[] = [
  {
    id: 'aud-demo-001',
    direction: 'outgoing',
    module: 'AUTH',
    event_type: 'USER_INVITED',
    actor_email: 'director.demo@example.com',
    recipients: ['newhire.demo@example.com', 'audit.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [AUTH] [USER_INVITED] [${TODAY_IST} 09:05 IST] DEMO-201`,
    payload_json: {
      employee_code: 'DEMO-201',
      role: 'employee',
      department: 'Engineering',
      invite_channel: 'email',
    },
    provider_msg_id: 're_demo_auth_001',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: istIso(TODAY_IST, '09:05'),
  },
  {
    id: 'aud-demo-002',
    direction: 'outgoing',
    module: 'ATTENDANCE',
    event_type: 'MISSED_LOGIN',
    actor_email: 'system.demo@example.com',
    recipients: ['director.demo@example.com', 'emp108.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [ATTENDANCE] [MISSED_LOGIN] [${TODAY_IST} 09:45 IST] DEMO-108`,
    payload_json: {
      employee_code: 'DEMO-108',
      scheduled_login_ist: '09:30',
      checked_at_ist: '09:45',
      leave_approved: false,
    },
    provider_msg_id: 're_demo_att_002',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: istIso(TODAY_IST, '09:45'),
  },
  {
    id: 'aud-demo-003',
    direction: 'outgoing',
    module: 'LEAVE',
    event_type: 'LEAVE_REJECTED',
    actor_email: 'director.demo@example.com',
    recipients: [
      'director.demo@example.com',
      'ops.archive@example.com',
      'emp112.demo@example.com',
    ],
    subject: `[SYNNOVIQ-RECORD] [LEAVE] [LEAVE_REJECTED] [${TODAY_IST} 11:15 IST] DEMO-112`,
    payload_json: {
      leave_id: 'demo-lv-099',
      employee_code: 'DEMO-112',
      requested_dates: [`${TODAY_IST}`, shiftIstCalendarDate(TODAY_IST, 1)],
      note: 'Release window overlap (Demo)',
    },
    provider_msg_id: null,
    delivery_status: 'failed',
    retry_count: 3,
    last_error: 'SMTP provider 503: temporary upstream outage after 3 retries (Demo)',
    created_at_ist: istIso(TODAY_IST, '11:15'),
  },
  {
    id: 'aud-demo-004',
    direction: 'outgoing',
    module: 'FINANCE',
    event_type: 'INVOICE_REMINDER_PENDING',
    actor_email: 'finance.demo@example.com',
    recipients: ['director.demo@example.com', 'accounts.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [FINANCE] [INVOICE_REMINDER_PENDING] [${TODAY_IST} 12:00 IST] DEMO-FIN`,
    payload_json: {
      invoice_ref: 'INV-DEMO-204',
      amount_inr: 125000,
      synthetic_ui_demo_note:
        'Retrying status is a synthetic frontend demonstration scenario only.',
    },
    provider_msg_id: null,
    // Synthetic UI demonstration scenario (not a confirmed persisted backend enum).
    delivery_status: 'retrying',
    retry_count: 1,
    last_error: 'Transient provider timeout; queued for retry (Demo)',
    created_at_ist: istIso(TODAY_IST, '12:00'),
  },
  {
    id: 'aud-demo-005',
    direction: 'outgoing',
    module: 'TASKS',
    event_type: 'OVERDUE_TASK',
    actor_email: 'system.demo@example.com',
    recipients: ['lead.demo@example.com', 'emp106.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [TASKS] [OVERDUE_TASK] [${DAYS_AGO_1} 17:30 IST] DEMO-106`,
    payload_json: {
      task_code: 'TSK-DEMO42',
      project_code: 'PRJ-DEMO07',
      due_date_ist: DAYS_AGO_2,
      days_overdue: 1,
    },
    provider_msg_id: null,
    delivery_status: 'failed',
    retry_count: 3,
    last_error: 'Recipient mailbox rejected message: 550 user unknown (Demo)',
    created_at_ist: istIso(DAYS_AGO_1, '17:30'),
  },
  {
    id: 'aud-demo-006',
    direction: 'outgoing',
    module: 'PROJECTS',
    event_type: 'MILESTONE_REVIEW_REQUESTED',
    actor_email: 'pm.demo@example.com',
    recipients: [
      'director.demo@example.com',
      'qa.demo@example.com',
      'lead.demo@example.com',
    ],
    subject: `[SYNNOVIQ-RECORD] [PROJECTS] [MILESTONE_REVIEW_REQUESTED] [${DAYS_AGO_2} 14:20 IST] DEMO-101`,
    payload_json: {
      project_code: 'PRJ-DEMO03',
      milestone: {
        title: 'API Integration Checkpoint (Demo)',
        phase: 2,
        deliverables: ['OpenAPI schema', 'Contract fixtures', 'QA checklist'],
      },
      owner_code: 'DEMO-101',
    },
    provider_msg_id: 're_demo_prj_006',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: istIso(DAYS_AGO_2, '14:20'),
  },
  {
    id: 'aud-demo-007',
    direction: 'incoming',
    module: 'CRM',
    event_type: 'MISSED_CLIENT_FOLLOWUP',
    actor_email: 'inbound.webhook@example.com',
    recipients: ['crm.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [CRM] [MISSED_CLIENT_FOLLOWUP] [${DAYS_AGO_3} 10:10 IST] DEMO-104`,
    payload_json: {
      lead_code: 'LED-DEMO18',
      channel: 'email_inbound',
      skip_reason: 'Duplicate message ID already processed within dedup window',
    },
    provider_msg_id: null,
    delivery_status: 'skipped',
    retry_count: 0,
    last_error: 'Skipped: duplicate webhook event (Demo)',
    created_at_ist: istIso(DAYS_AGO_3, '10:10'),
  },
  {
    id: 'aud-demo-008',
    direction: 'outgoing',
    module: 'TIME_LOGS',
    event_type: 'TIME_LOG_VERIFIED',
    actor_email: 'lead.demo@example.com',
    recipients: ['emp103.demo@example.com', 'audit.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [TIME_LOGS] [TIME_LOG_VERIFIED] [${DAYS_AGO_4} 18:10 IST] DEMO-103`,
    payload_json: {
      time_log_code: 'TML-DEMO88',
      employee_code: 'DEMO-103',
      hours_verified: 7.5,
      billable: true,
    },
    provider_msg_id: 're_demo_tml_008',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: istIso(DAYS_AGO_4, '18:10'),
  },
  {
    id: 'aud-demo-009',
    direction: 'outgoing',
    module: 'SYSTEM_AUDIT',
    event_type: 'RECORD_ARCHIVED',
    actor_email: 'director.demo@example.com',
    recipients: ['director.demo@example.com', 'compliance.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [SYSTEM_AUDIT] [RECORD_ARCHIVED] [${DAYS_AGO_6} 16:40 IST] DEMO-001`,
    payload_json: {
      entity_type: 'client',
      entity_code: 'CLT-DEMO12',
      reason: 'Inactive engagement closed (Demo)',
      archived_fields: ['status', 'deleted_at'],
    },
    provider_msg_id: 're_demo_sys_009',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: istIso(DAYS_AGO_6, '16:40'),
  },
  {
    id: 'aud-demo-010',
    direction: 'incoming',
    module: 'CRM',
    event_type: 'LEAD_INQUIRY_RECEIVED',
    actor_email: 'prospect.demo@example.com',
    recipients: ['sales.demo@example.com', 'director.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [CRM] [LEAD_INQUIRY_RECEIVED] [${DAYS_AGO_9} 11:02 IST] DEMO-EXT`,
    payload_json: {
      lead_code: 'LED-DEMO25',
      source: 'inbound_email',
      company: 'Northstar Logistics (Demo)',
      tags: ['enterprise', 'q4-pipeline'],
    },
    provider_msg_id: 're_demo_crm_010',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: istIso(DAYS_AGO_9, '11:02'),
  },
  {
    id: 'aud-demo-011',
    direction: 'outgoing',
    module: 'FINANCE',
    event_type: 'PAYMENT_RECEIPT_FAILED',
    actor_email: 'finance.demo@example.com',
    recipients: ['director.demo@example.com', 'billing.demo@example.com'],
    subject: `[SYNNOVIQ-RECORD] [FINANCE] [PAYMENT_RECEIPT_FAILED] [${DAYS_AGO_12} 15:25 IST] DEMO-FIN`,
    payload_json: {
      payment_ref: 'PAY-DEMO-512',
      invoice_ref: 'INV-DEMO-188',
      currency: 'INR',
      amount: 84000,
    },
    provider_msg_id: null,
    delivery_status: 'failed',
    retry_count: 3,
    last_error: 'API rate limit exceeded across all retry attempts (Demo)',
    created_at_ist: istIso(DAYS_AGO_12, '15:25'),
  },
  {
    id: 'aud-demo-012',
    direction: 'outgoing',
    module: 'ATTENDANCE',
    event_type: 'OVER_BREAK',
    actor_email: 'system.demo@example.com',
    recipients: [
      'director.demo@example.com',
      'ops.lead.demo@example.com',
      'emp107.demo@example.com',
    ],
    subject: `[SYNNOVIQ-RECORD] [ATTENDANCE] [OVER_BREAK] [${DAYS_AGO_15} 13:18 IST] DEMO-107 — Extended lunch break threshold exceeded beyond scheduled male lunch slot window`,
    payload_json: {
      employee_code: 'DEMO-107',
      break_details: {
        break_type: 'lunch',
        scheduled_window: '12:30-13:00',
        actual_duration_mins: 48,
        over_break_mins: 18,
      },
      flags: ['over_break', 'missed_relogin'],
    },
    provider_msg_id: 're_demo_att_012',
    delivery_status: 'sent',
    retry_count: 0,
    last_error: null,
    created_at_ist: istIso(DAYS_AGO_15, '13:18'),
  },
]

function cloneJsonValue<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneJsonValue(item)) as unknown as T
  }
  const cloned: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    cloned[key] = cloneJsonValue(entry)
  }
  return cloned as T
}

function cloneAuditRecord(record: EmailAuditRecord): EmailAuditRecord {
  return {
    ...record,
    recipients: [...record.recipients],
    payload_json: cloneJsonValue(record.payload_json),
  }
}

export function getMockEmailAuditRecords(): EmailAuditRecord[] {
  return BASE_MOCK_EMAIL_AUDIT_RECORDS.map(cloneAuditRecord)
}

export function getMockEmailAuditRecordById(id: string): EmailAuditRecord | null {
  const normalized = id.trim()
  if (!normalized) {
    return null
  }
  const found = BASE_MOCK_EMAIL_AUDIT_RECORDS.find(
    (record) => record.id === normalized,
  )
  return found ? cloneAuditRecord(found) : null
}
