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
