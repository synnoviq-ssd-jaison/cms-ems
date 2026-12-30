import { formatShortCode } from '@/lib/business-codes';
import { getUserAttributionParts, type AttributionUser } from '@/lib/user-attribution';
import type { DatePreset } from '../schemas/reports.schemas';

export interface DateBounds {
  startDate: string;
  endDate: string;
}

export function getKolkataTodayString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getKolkataDateBounds(
  preset: DatePreset,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date(),
): DateBounds {
  const today = getKolkataTodayString(now);

  if (preset === 'today') {
    return { startDate: today, endDate: today };
  }

  if (preset === 'week') {
    // Parse the Kolkata YYYY-MM-DD calendar date in UTC so midnight IST does not shift to the prior UTC day.
    const [year, month, day] = today.split('-').map(Number);
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = utcDate.getUTCDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const mondayUtc = new Date(utcDate.getTime() - diffToMonday * 86_400_000);
    return {
      startDate: mondayUtc.toISOString().slice(0, 10),
      endDate: today,
    };
  }

  if (preset === 'month') {
    return {
      startDate: `${today.slice(0, 7)}-01`,
      endDate: today,
    };
  }

  if (preset === 'custom') {
    const fallbackEnd = customStart && customStart > today ? customStart : today
    const fallbackStart = customEnd && customEnd < today ? customEnd : today
    return {
      startDate: customStart || fallbackStart,
      endDate: customEnd || fallbackEnd,
    }
  }

  return {
    startDate: customStart || today,
    endDate: customEnd || today,
  }
}

export function toKolkataDateString(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed.slice(0, 10);
  }
  return getKolkataTodayString(parsed);
}

export function formatKolkataBusinessDate(
  isoTimestamp: string | null | undefined,
): string {
  if (!isoTimestamp) {
    return '—';
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoTimestamp.trim())) {
    return isoTimestamp.trim();
  }
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp.slice(0, 10);
  }
  return getKolkataTodayString(date);
}

export function isCompanyWorkingDay(isoDate: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return false;
  }
  // Confirmed company workweek: Monday (1) through Saturday (6); Sunday (0) is the non-working day.
  return date.getUTCDay() !== 0;
}

export function countCompanyWorkingDays(startDate: string, endDate: string): number {
  const startMs = new Date(`${startDate.slice(0, 10)}T00:00:00Z`).getTime();
  const endMs = new Date(`${endDate.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return 0;
  }
  let workingDays = 0;
  for (let ts = startMs; ts <= endMs; ts += 86_400_000) {
    if (new Date(ts).getUTCDay() !== 0) {
      workingDays += 1;
    }
  }
  return workingDays;
}

export function isDateInRange(
  value: string | null | undefined,
  startDate: string,
  endDate: string,
): boolean {
  const normalized = toKolkataDateString(value);
  if (!normalized) {
    return false;
  }
  return normalized >= startDate && normalized <= endDate;
}

export function safePercentage(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const raw = String(value);
  const trimmed = raw.trimStart();
  const safe =
    trimmed.startsWith('=') ||
    trimmed.startsWith('+') ||
    trimmed.startsWith('-') ||
    trimmed.startsWith('@') ||
    trimmed.startsWith('\t') ||
    trimmed.startsWith('\r')
      ? `'${raw}`
      : raw;

  if (safe.includes(',') || safe.includes('"') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvContent(
  headers: readonly string[],
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[],
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function buildTimeLogCsvRows(
  timeLogs: readonly {
    id: string;
    user_id: string;
    task_id: string;
    started_at: string | null;
    ended_at: string | null;
    hours_spent: number | null;
    is_billable: boolean;
    verified_at: string | null;
  }[],
  employeesById: ReadonlyMap<string, { full_name: string }>,
  tasksById: ReadonlyMap<string, { title: string }>,
): Array<Array<string | number | boolean | null>> {
  return timeLogs.map((log) => [
    log.id,
    employeesById.get(log.user_id)?.full_name ?? log.user_id,
    tasksById.get(log.task_id)?.title ?? log.task_id,
    log.started_at ?? '',
    log.ended_at ?? '',
    log.hours_spent ?? '',
    log.is_billable ? 'Yes' : 'No',
    log.verified_at ?? '',
  ]);
}

export function buildCrmCsvRows(
  leads: readonly {
    id: string;
    short_code?: string | null;
    prospect_name: string;
    stage: string;
    source: string | null;
    next_followup_at: string | null;
    created_at: string;
    assigned_by?: string | null;
    owner_id: string;
  }[],
  employeesById: ReadonlyMap<string, AttributionUser>,
): Array<Array<string | number | boolean | null>> {
  return leads.map((l) => {
    const assignedBy = getUserAttributionParts(
      l.assigned_by ?? l.owner_id,
      employeesById,
      'N/A',
    );
    const assignedTo = getUserAttributionParts(l.owner_id, employeesById, 'N/A');
    return [
      formatShortCode('LED', l.id, l.short_code),
      l.prospect_name,
      l.stage,
      l.source ?? '',
      toKolkataDateString(l.next_followup_at),
      toKolkataDateString(l.created_at),
      assignedBy.name,
      assignedBy.employeeId,
      assignedBy.position,
      assignedTo.name,
      assignedTo.employeeId,
      assignedTo.position,
    ];
  });
}

export function buildTaskCsvRows(
  tasks: readonly {
    id: string;
    short_code?: string | null;
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
    est_hours: number | null;
    assigned_by?: string | null;
    assignee_id: string;
  }[],
  employeesById: ReadonlyMap<string, AttributionUser>,
): Array<Array<string | number | boolean | null>> {
  return tasks.map((t) => {
    const assignedBy = getUserAttributionParts(t.assigned_by, employeesById, 'N/A');
    const assignedTo = getUserAttributionParts(t.assignee_id, employeesById, 'N/A');
    return [
      formatShortCode('TSK', t.id, t.short_code),
      t.title,
      t.status,
      t.priority,
      t.due_date ?? '',
      t.est_hours ?? '',
      assignedBy.name,
      assignedBy.employeeId,
      assignedBy.position,
      assignedTo.name,
      assignedTo.employeeId,
      assignedTo.position,
    ];
  });
}

export function buildCapacityLeaveCsvRows(
  leaves: readonly {
    id: string;
    short_code?: string | null;
    user_id: string;
    approved_by?: string | null;
    leave_type: string;
    status: string;
    start_date: string;
    end_date: string;
  }[],
  employeesById: ReadonlyMap<string, AttributionUser>,
): Array<Array<string | number | boolean | null>> {
  return leaves.map((leave) => {
    const applicant = getUserAttributionParts(leave.user_id, employeesById, 'N/A');
    const actionedBy = getUserAttributionParts(
      leave.approved_by,
      employeesById,
      leave.status === 'pending' ? 'Pending' : 'N/A',
    );
    const department = employeesById.get(leave.user_id)?.department ?? '';
    return [
      formatShortCode('LV', leave.id, leave.short_code),
      applicant.name,
      applicant.employeeId,
      applicant.position,
      department,
      leave.leave_type,
      leave.status,
      leave.start_date,
      leave.end_date,
      actionedBy.name,
      actionedBy.employeeId,
      actionedBy.position,
    ];
  });
}

export const CAPACITY_MINUTES_PER_EMPLOYEE = 8 * 60 + 10; // 490 minutes (8h 10m)

export function computeDailyCapacityMinutes(activeEmployeeCount: number): number {
  const safeCount = Math.max(0, Math.floor(Number(activeEmployeeCount) || 0));
  return safeCount * CAPACITY_MINUTES_PER_EMPLOYEE;
}

export function formatMinutesAsHoursMinutes(totalMinutes: number | null | undefined): string {
  const safeMinutes = Math.max(0, Math.round(Number(totalMinutes ?? 0) || 0));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  return `${hours}:${String(minutes).padStart(2, '0')} hrs`;
}

export function formatDailyCapacityFromEmployees(activeEmployeeCount: number): string {
  return formatMinutesAsHoursMinutes(computeDailyCapacityMinutes(activeEmployeeCount));
}
