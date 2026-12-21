export { DirectorAttendancePage } from '@/modules/attendance/pages/DirectorAttendancePage'
export { EmployeeAttendanceSection } from '@/modules/attendance/components/EmployeeAttendanceSection'
export {
  TEAM_ATTENDANCE_REFETCH_INTERVAL_MS,
  attendanceKeys,
  useAttendanceSummary,
  useEmployeeAttendance,
  useTeamAttendance,
} from '@/modules/attendance/hooks/useAttendance'
export type { AttendanceQueryOptions } from '@/modules/attendance/hooks/useAttendance'
export {
  buildAttendanceScopeKey,
  canAccessTeamAttendanceBoard,
  canViewEmployeeAttendance,
  resolveTeamAttendanceScope,
  scopeAttendanceRecords,
  scopeAttendanceRecordsForViewer,
} from '@/modules/attendance/utils/attendance.permissions'
export type {
  AttendanceScope,
  AttendanceTargetEmployee,
  AttendanceViewer,
} from '@/modules/attendance/utils/attendance.permissions'
export {
  getAttendanceSummary,
  getEmployeeAttendance,
  listAttendanceDepartments,
  listTeamAttendance,
} from '@/modules/attendance/services/attendance.service'
export {
  mapBackendSessionToAttendanceRecord,
  mapBackendSessionsToAttendanceRecords,
  resolveLunchSlotFromGender,
} from '@/modules/attendance/utils/attendance.adapter'
export {
  ATTENDANCE_FILTER_OPTIONS,
  ATTENDANCE_STATUS_LABELS,
  DAILY_STATUS_LABELS,
  buildAttendanceDepartmentOptions,
  computeAttendanceSummary,
  filterAttendanceRecords,
  formatDelayDuration,
  formatIstTimestamp,
  formatWorkedDuration,
  getAttendanceStatusBadgeVariant,
  getAttendanceStatusLabel,
  getDailyStatusBadgeVariant,
  getDailyStatusLabel,
  getDelayFlagBadgeVariant,
  getTodayIstDateString,
  isApprovedLeave,
  isBreakStatus,
  isLateOrOverBreakFlagged,
  isShortHoursDisplayFlag,
  isUninformedAbsence,
  isValidIstDateString,
  matchesAttendanceSearch,
  matchesAttendanceStatusFilter,
} from '@/modules/attendance/utils/attendance.utils'
export {
  AttendanceModuleError,
  LUNCH_SLOT_LABELS,
  SYNNOVIQ_DEFAULT_SHIFT_CONFIG,
  TARGET_WORK_DURATION_MINUTES,
} from '@/modules/attendance/types/attendance.types'
export type {
  AttendanceBreakDetail,
  AttendanceBreakType,
  AttendanceDataSource,
  AttendanceDelayFlag,
  AttendanceDelayFlagType,
  AttendanceErrorCode,
  AttendanceFilters,
  AttendanceFilterStatus,
  AttendanceListResponse,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  AttendanceSummaryResponse,
  BackendActiveBreak,
  BackendAttendanceCurrentState,
  BackendAttendanceSessionRecord,
  BackendBreakType,
  BackendDailyStatus,
  EmployeeAttendanceResponse,
  GenderCategory,
  LunchSlot,
  ShiftBreakWindow,
  ShiftScheduleConfig,
  ShiftWorkingDay,
} from '@/modules/attendance/types/attendance.types'
