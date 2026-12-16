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
