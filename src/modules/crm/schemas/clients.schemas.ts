import { z } from 'zod'
import { optionalPhoneSchema } from '@/lib/phone'

export const clientStatusSchema = z.enum(['Active', 'Archived'])

export const clientFormSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, 'Company name must be at least 2 characters.')
    .max(120, 'Company name must be 120 characters or fewer.'),
  contactName: z
    .string()
    .trim()
    .min(2, 'Primary contact name is required.')
    .max(120, 'Primary contact name must be 120 characters or fewer.'),
  contactEmail: z
    .string()
    .trim()
    .min(1, 'Contact email is required.')
    .email('Enter a valid email address.'),
  contactPhone: optionalPhoneSchema('IN'),
  city: z
    .string()
    .trim()
    .max(100, 'Country or location must be 100 characters or fewer.'),
})

export type ClientFormValues = z.infer<typeof clientFormSchema>
