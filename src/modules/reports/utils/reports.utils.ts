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
    const base = new Date(`${today}T00:00:00+05:30`);
    const dayOfWeek = base.getUTCDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(base.getTime() - diffToMonday * 86400000);
    return {
      startDate: getKolkataTodayString(monday),
      endDate: today,
    };
  }

  if (preset === 'month') {
    return {
      startDate: `${today.slice(0, 7)}-01`,
      endDate: today,
    };
  }

  return {
    startDate: customStart || today,
    endDate: customEnd || today,
  };
}

export function isDateInRange(
  value: string | null | undefined,
  startDate: string,
  endDate: string,
): boolean {
  if (!value) {
    return false;
  }
  const normalized = value.slice(0, 10);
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
