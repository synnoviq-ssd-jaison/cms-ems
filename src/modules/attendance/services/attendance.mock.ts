import { getKolkataTodayString } from '@/modules/reports/utils/reports.utils'
import type { BackendAttendanceSessionRecord } from '@/modules/attendance/types/director-board.types'

/**
 * TEMPORARY SYNTHETIC DEMONSTRATION DATA ONLY.
 *
 * - Matches Jaison's confirmed Phase 3–4 backend transport shape
 *   (`BackendAttendanceSessionRecord`), and is mapped through
 *   `mapBackendSessionToAttendanceRecord` inside `attendance.service.ts`.
 * - Strictly fictional employees, IDs, codes, departments, and timestamps.
 *   Does NOT reuse Jaison's sample employee record.
 * - Never enabled automatically in production builds.
 * - Anchored to a single IST calendar date (`DEMO_ATTENDANCE_DATE_IST`);
 *   requesting any other/historical date returns an empty array.
 */
export const MOCK_ATTENDANCE_DATA_SOURCE = 'mock_demo' as const

export const DEMO_ATTENDANCE_DATE_IST = getKolkataTodayString()

function istTimestamp(dateIst: string, hhmm: string): string {
  return `${dateIst}T${hhmm}:00+05:30`
}

export function isMockAttendanceEnabled(): boolean {
  return import.meta.env.DEV === true && import.meta.env.MODE !== 'production'
}

const BASE_DEMO_BACKEND_SESSIONS: readonly BackendAttendanceSessionRecord[] = [
  {
    id: 'demo-sess-001',
    user_id: 'demo-usr-001',
    employee_code: 'DEMO-101',
    full_name: 'Aarav Kulkarni',
    department: 'Engineering',
    gender_category: 'male',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:28'),
    check_out_at: null,
    current_state: 'active',
    net_worked_mins: 215,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: null,
    active_break: null,
  },
  {
    id: 'demo-sess-002',
    user_id: 'demo-usr-002',
    employee_code: 'DEMO-102',
    full_name: 'Meera Iyer',
    department: 'Design',
    gender_category: 'female',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:30'),
    check_out_at: null,
    current_state: 'on_break',
    net_worked_mins: 110,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: null,
    active_break: {
      id: 'demo-brk-002',
      break_type: 'morning',
      reason: null,
      started_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '11:20'),
      ended_at: null,
      duration_mins: 7,
      is_over_break: false,
    },
  },
  {
    id: 'demo-sess-003',
    user_id: 'demo-usr-003',
    employee_code: 'DEMO-103',
    full_name: 'Rohan Deshmukh',
    department: 'Operations',
    gender_category: 'male',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:29'),
    check_out_at: null,
    current_state: 'on_break',
    net_worked_mins: 180,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: null,
    active_break: {
      id: 'demo-brk-003',
      break_type: 'lunch',
      reason: null,
      started_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '12:30'),
      ended_at: null,
      duration_mins: 22,
      is_over_break: false,
    },
  },
  {
    id: 'demo-sess-004',
    user_id: 'demo-usr-004',
    employee_code: 'DEMO-104',
    full_name: 'Neha Verma',
    department: 'Sales',
    gender_category: 'female',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:30'),
    check_out_at: null,
    current_state: 'on_break',
    net_worked_mins: 370,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: null,
    active_break: {
      id: 'demo-brk-004',
      break_type: 'evening',
      reason: null,
      started_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '16:20'),
      ended_at: null,
      duration_mins: 6,
      is_over_break: false,
    },
  },
  {
    id: 'demo-sess-005',
    user_id: 'demo-usr-005',
    employee_code: 'DEMO-105',
    full_name: 'Kabir Nair',
    department: 'Engineering',
    gender_category: 'male',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:27'),
    check_out_at: null,
    current_state: 'paused',
    net_worked_mins: 133,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: null,
    active_break: {
      id: 'demo-brk-005',
      break_type: 'authorized_pause',
      reason: 'Approved client site briefing (Demo)',
      started_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '11:40'),
      ended_at: null,
      duration_mins: 35,
      is_over_break: false,
    },
  },
  {
    id: 'demo-sess-006',
    user_id: 'demo-usr-006',
    employee_code: 'DEMO-106',
    full_name: 'Priya Menon',
    department: 'Design',
    gender_category: 'female',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:48'),
    check_out_at: null,
    current_state: 'active',
    net_worked_mins: 185,
    late_mins: 18,
    over_break_mins: 0,
    daily_status: null,
    active_break: null,
  },
  {
    id: 'demo-sess-007',
    user_id: 'demo-usr-007',
    employee_code: 'DEMO-107',
    full_name: 'Siddharth Rao',
    department: 'Operations',
    gender_category: 'male',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:30'),
    check_out_at: null,
    current_state: 'on_break',
    net_worked_mins: 180,
    late_mins: 0,
    over_break_mins: 9,
    daily_status: null,
    active_break: {
      id: 'demo-brk-007',
      break_type: 'lunch',
      reason: null,
      started_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '12:30'),
      ended_at: null,
      duration_mins: 39,
      is_over_break: true,
    },
  },
  {
    id: null,
    user_id: 'demo-usr-008',
    employee_code: 'DEMO-108',
    full_name: 'Ananya Joshi',
    department: 'Sales',
    gender_category: 'female',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: null,
    check_out_at: null,
    current_state: 'not_logged_in',
    net_worked_mins: 0,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: null,
    active_break: null,
  },
  {
    id: 'demo-sess-009',
    user_id: 'demo-usr-009',
    employee_code: 'DEMO-109',
    full_name: 'Vikramaditya Sen',
    department: 'Engineering',
    gender_category: 'male',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:25'),
    check_out_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '18:35'),
    current_state: 'logged_out',
    net_worked_mins: 500,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: 'present',
    active_break: null,
  },
  {
    id: 'demo-sess-010',
    user_id: 'demo-usr-010',
    employee_code: 'DEMO-110',
    full_name: 'Divya Pillai',
    department: 'Sales',
    gender_category: 'female',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:45'),
    check_out_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '17:40'),
    current_state: 'logged_out',
    net_worked_mins: 430,
    late_mins: 15,
    over_break_mins: 0,
    daily_status: 'late_short_hours',
    active_break: null,
  },
  {
    id: null,
    user_id: 'demo-usr-011',
    employee_code: 'DEMO-111',
    full_name: 'Ishaan Bhat',
    department: 'Engineering',
    gender_category: 'male',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: null,
    check_out_at: null,
    current_state: 'not_logged_in',
    net_worked_mins: 0,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: 'approved_paid_leave',
    active_break: null,
  },
  {
    id: null,
    user_id: 'demo-usr-012',
    employee_code: 'DEMO-112',
    full_name: 'Kavya Subramanian',
    department: 'Design',
    gender_category: 'female',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: null,
    check_out_at: null,
    current_state: 'not_logged_in',
    net_worked_mins: 0,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: 'approved_unpaid_leave',
    active_break: null,
  },
  {
    id: null,
    user_id: 'demo-usr-013',
    employee_code: 'DEMO-113',
    full_name: 'Nikhil Kapoor',
    department: 'Operations',
    gender_category: 'male',
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: null,
    check_out_at: null,
    current_state: 'not_logged_in',
    net_worked_mins: 0,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: 'uninformed_absence',
    active_break: null,
  },
  {
    id: 'demo-sess-014',
    user_id: 'demo-usr-014',
    employee_code: 'DEMO-114',
    full_name: 'Tanvi Kulkarni',
    department: 'Engineering',
    gender_category: null,
    work_date: DEMO_ATTENDANCE_DATE_IST,
    check_in_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '09:30'),
    check_out_at: istTimestamp(DEMO_ATTENDANCE_DATE_IST, '13:30'),
    current_state: 'logged_out',
    // Half-day requires net_worked_mins < 245 per confirmed attendance_check_out rules.
    net_worked_mins: 210,
    late_mins: 0,
    over_break_mins: 0,
    daily_status: 'half_day',
    active_break: null,
  },
]

function cloneBackendSession(
  record: BackendAttendanceSessionRecord,
): BackendAttendanceSessionRecord {
  return {
    ...record,
    active_break: record.active_break ? { ...record.active_break } : null,
    attendance_breaks: Array.isArray(record.attendance_breaks)
      ? record.attendance_breaks.map((brk) => ({ ...brk }))
      : record.attendance_breaks,
  }
}

export function getMockBackendSessionsForDate(
  dateIst: string,
): BackendAttendanceSessionRecord[] {
  if (dateIst !== DEMO_ATTENDANCE_DATE_IST) {
    return []
  }
  return BASE_DEMO_BACKEND_SESSIONS.map(cloneBackendSession)
}

export function getMockBackendSessionsForEmployee(
  employeeId: string,
  options?: { startDate?: string; endDate?: string },
): BackendAttendanceSessionRecord[] {
  const normalizedId = employeeId.trim()
  if (!normalizedId) {
    return []
  }

  return BASE_DEMO_BACKEND_SESSIONS.filter((record) => {
    if (record.user_id !== normalizedId) {
      return false
    }
    if (options?.startDate && record.work_date < options.startDate) {
      return false
    }
    if (options?.endDate && record.work_date > options.endDate) {
      return false
    }
    return true
  }).map(cloneBackendSession)
}
