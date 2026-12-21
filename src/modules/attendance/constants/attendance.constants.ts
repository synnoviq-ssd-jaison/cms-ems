import type {
  AttendanceCalendarStatus,
  AttendanceEventType,
  BreakType,
  GenderCategory,
  ShiftState,
} from '@/modules/attendance/types/attendance.types'

export const ATTENDANCE_TIMEZONE = 'Asia/Kolkata' as const

export const OFFICIAL_ATTENDANCE_SCHEDULE = {
  timezone: ATTENDANCE_TIMEZONE,
  workingDays: [1, 2, 3, 4, 5, 6] as const, // Monday (1) to Saturday (6)
  weeklyOffDay: 0 as const, // Sunday (0)
  checkInTime: '09:30',
  checkInLabel: '9:30 AM IST',
  checkOutTime: '18:30',
  checkOutLabel: '6:30 PM IST',
  morningBreak: {
    start: '11:20',
    end: '11:30',
    durationMinutes: 10,
    label: '11:20 AM – 11:30 AM IST',
  },
  lunchBreaks: {
    male: {
      start: '12:30',
      end: '13:00',
      durationMinutes: 30,
      label: '12:30 PM – 1:00 PM IST',
    },
    female: {
      start: '13:00',
      end: '13:30',
      durationMinutes: 30,
      label: '1:00 PM – 1:30 PM IST',
    },
  },
  eveningBreak: {
    start: '16:20',
    end: '16:30',
    durationMinutes: 10,
    label: '4:20 PM – 4:30 PM IST',
  },
  standardDailyTargetMinutes: 490, // 8 hours 10 minutes
  standardWeeklyTargetMinutes: 2940, // 49 hours (6 working days)
  halfDayThresholdMinutes: 245, // below 245 minutes
} as const

export const SHIFT_STATES: readonly ShiftState[] = [
  'not_logged_in',
  'active',
  'morning_break',
  'lunch_break',
  'evening_break',
  'authorized_pause',
  'logged_out',
] as const

export const SHIFT_STATE_LABELS: Record<ShiftState, string> = {
  not_logged_in: 'Not Logged In',
  active: 'Active / Working',
  morning_break: 'Morning Break',
  lunch_break: 'Lunch Break',
  evening_break: 'Evening Break',
  authorized_pause: 'Authorized Pause',
  logged_out: 'Logged Out',
}

export const GENDER_CATEGORY_OPTIONS: readonly {
  value: GenderCategory
  label: string
  lunchWindowLabel: string
}[] = [
  {
    value: 'male',
    label: 'Male',
    lunchWindowLabel: OFFICIAL_ATTENDANCE_SCHEDULE.lunchBreaks.male.label,
  },
  {
    value: 'female',
    label: 'Female',
    lunchWindowLabel: OFFICIAL_ATTENDANCE_SCHEDULE.lunchBreaks.female.label,
  },
] as const

export const ATTENDANCE_EVENT_LABELS: Record<AttendanceEventType, string> = {
  login: 'Login',
  morning_break_out: 'Morning Break Out',
  morning_break_in: 'Morning Break In',
  lunch_break_out: 'Lunch Out',
  lunch_break_in: 'Lunch In',
  evening_break_out: 'Evening Break Out',
  evening_break_in: 'Evening Break In',
  authorized_pause: 'Authorized Pause',
  resume: 'Resume / Re-Login',
  logout: 'Logout',
}

export const BREAK_TYPE_LABELS: Record<BreakType, string> = {
  morning: 'Morning Break',
  lunch: 'Lunch Break',
  evening: 'Evening Break',
}

export const CALENDAR_STATUS_OPTIONS: readonly AttendanceCalendarStatus[] = [
  'present',
  'late_short_hours',
  'half_day',
  'approved_paid_leave',
  'approved_unpaid_leave',
  'uninformed_absence',
] as const

export const CALENDAR_STATUS_LABELS: Record<AttendanceCalendarStatus, string> = {
  present: 'Present',
  late_short_hours: 'Late / Short Hours',
  half_day: 'Half-Day',
  approved_paid_leave: 'Approved Paid Leave',
  approved_unpaid_leave: 'Approved Unpaid Leave',
  uninformed_absence: 'Uninformed Absence',
}

export const WEEKDAY_HEADERS = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
] as const

export const MAX_PAUSE_REASON_LENGTH = 300
