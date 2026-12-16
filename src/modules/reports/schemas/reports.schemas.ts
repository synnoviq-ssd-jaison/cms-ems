import { z } from 'zod';

export const reportCategorySchema = z.enum([
  'crm',
  'projects',
  'tasks',
  'time-logs',
  'capacity-leaves',
  'finance',
  'commercial',
]);

export const datePresetSchema = z.enum(['today', 'week', 'month', 'custom']);

function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const reportFiltersSchema = z
  .object({
    preset: datePresetSchema.default('month'),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    department: z.string().optional(),
    employeeId: z.string().optional(),
    projectId: z.string().optional(),
    status: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.preset !== 'custom') {
        return true;
      }
      if (data.startDate && !isValidIsoCalendarDate(data.startDate)) {
        return false;
      }
      if (data.endDate && !isValidIsoCalendarDate(data.endDate)) {
        return false;
      }
      if (!data.startDate || !data.endDate) {
        return true;
      }
      return data.startDate <= data.endDate;
    },
    {
      message: 'Start date must be on or before end date.',
      path: ['endDate'],
    },
  );

export type ReportCategory = z.infer<typeof reportCategorySchema>;
export type DatePreset = z.infer<typeof datePresetSchema>;
export type ReportFilters = z.infer<typeof reportFiltersSchema>;
