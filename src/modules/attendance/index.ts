export {
  ATTENDANCE_EVENT_LABELS,
  ATTENDANCE_TIMEZONE,
  BREAK_TYPE_LABELS,
  CALENDAR_STATUS_LABELS,
  CALENDAR_STATUS_OPTIONS,
  GENDER_CATEGORY_OPTIONS,
  MAX_PAUSE_REASON_LENGTH,
  OFFICIAL_ATTENDANCE_SCHEDULE,
  SHIFT_STATES,
  SHIFT_STATE_LABELS,
  WEEKDAY_HEADERS,
} from '@/modules/attendance/constants/attendance.constants'
export { AttendanceModuleError } from '@/modules/attendance/types/attendance.types'
export type {
  ActiveBreakInfo,
  AttendanceActionEligibility,
  AttendanceActionResponse,
  AttendanceCalendarStatus,
  AttendanceErrorCode,
  AttendanceEvent,
  AttendanceEventType,
  AttendanceLoadState,
  AttendanceProfileSnapshot,
  AttendanceSession,
  AuthorizedPauseRequest,
  BreakEligibility,
  BreakType,
  ComplianceCounters,
  DailyAttendanceSummary,
  GenderCategory,
  MonthlyAttendanceCalendarResponse,
  MonthlyCalendarRecord,
  ServerTimeSnapshot,
  ShiftState,
} from '@/modules/attendance/types/attendance.types'
export {
  buildMonthlyAttendanceCalendarGrid,
  canPerformAttendanceActions,
  canViewEmployeeAttendance,
  computeLiveWorkedSeconds,
  computeServerAnchoredElapsedSeconds,
  createServerTimeSnapshot,
  formatDurationHms,
  formatGenderCategoryLabel,
  formatKolkataDateLabel,
  formatKolkataTime,
  formatKolkataTimeWithSeconds,
  formatMinutesAsHoursMinutes,
  formatMonthYearLabel,
  getBreakLabel,
  getCalendarStatusBadge,
  getDailyProgressPercentage,
  getDisplayBreakOverrun,
  getKolkataDateFromServerIso,
  getLunchBreakSlotForGender,
  getMonotonicNowMs,
  getNextMonth,
  getPreviousMonth,
  getServerAnchoredNowMs,
  getShiftStateBadge,
  isOnBreakOrPause,
  resolveAttendanceActionControls,
  shouldConfirmEarlyCheckout,
  validatePauseReason,
} from '@/modules/attendance/utils/attendance.utils'
export type {
  AttendanceActionControlState,
  AttendanceCalendarCell,
  CalendarCellKind,
} from '@/modules/attendance/utils/attendance.utils'
export {
  PENDING_ATTENDANCE_BACKEND_MESSAGE,
  getAttendanceAdapter,
  isAttendanceBackendConfigured,
  resetAttendanceAdapter,
  setAttendanceAdapter,
  unconfiguredAttendanceAdapter,
} from '@/modules/attendance/services/attendance.adapter'
export type { AttendanceApiAdapter } from '@/modules/attendance/services/attendance.adapter'
export {
  fetchEmployeeAttendanceSnapshot,
  fetchEmployeeMonthlyCalendar,
  fetchMyAttendanceSession,
  performAuthorizedPause,
  performCheckIn,
  performCheckOut,
  performResumeShift,
  performStartBreak,
} from '@/modules/attendance/services/attendance.service'
export {
  ATTENDANCE_QUERY_KEYS,
  useAttendanceAuthorizedPauseMutation,
  useAttendanceCheckInMutation,
  useAttendanceCheckOutMutation,
  useAttendanceResumeMutation,
  useAttendanceStartBreakMutation,
  useEmployeeAttendanceSnapshot,
  useEmployeeMonthlyCalendar,
  useMyAttendanceSession,
  useServerAnchoredClock,
} from '@/modules/attendance/hooks/useAttendance'
export {
  CalendarStatusBadge,
  ShiftStateBadge,
} from '@/modules/attendance/components/AttendanceStatusBadge'
export { AuthorizedPauseDialog } from '@/modules/attendance/components/AuthorizedPauseDialog'
export { EarlyCheckoutConfirmDialog } from '@/modules/attendance/components/EarlyCheckoutConfirmDialog'
export { AttendanceTimerWidget } from '@/modules/attendance/components/AttendanceTimerWidget'
export { AttendanceNavbarIndicator } from '@/modules/attendance/components/AttendanceNavbarIndicator'
export { AttendanceTimeline } from '@/modules/attendance/components/AttendanceTimeline'
export { AttendanceCalendar } from '@/modules/attendance/components/AttendanceCalendar'
export { AttendanceProfileTab } from '@/modules/attendance/components/AttendanceProfileTab'
export { DirectorAttendancePage } from '@/modules/attendance/pages/DirectorAttendancePage'
export { EmployeeAttendanceSection } from '@/modules/attendance/components/EmployeeAttendanceSection'
export {
  canAccessTeamAttendanceBoard,
} from '@/modules/attendance/utils/attendance.permissions'
