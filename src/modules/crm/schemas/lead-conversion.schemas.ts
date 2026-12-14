import { z } from 'zod'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'

export function isValidKolkataTargetDate(
  dateStr: string,
  now: Date = new Date(),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false
  }
  const parsed = new Date(`${dateStr}T00:00:00+05:30`)
  if (Number.isNaN(parsed.getTime())) {
    return false
  }
  return dateStr >= getKolkataDateString(now)
}

export const convertLeadSchema = z.object({
  lead: z.string().uuid('Valid lead ID is required.'),
  project_name: z
    .string()
    .trim()
    .min(2, 'Project name must be at least 2 characters.'),
  target_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Target date must be in YYYY-MM-DD format.')
    .refine((val) => isValidKolkataTargetDate(val), {
      message: 'Target date cannot be in the past (Asia/Kolkata).',
    }),
})

export type ConvertLeadPayload = z.input<typeof convertLeadSchema>
