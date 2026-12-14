import { z } from 'zod'

export const clientStatusSchema = z.enum(['Active', 'Onboarding', 'At Risk', 'Inactive'])

export const clientFormSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name must be at least 2 characters.'),
  contactName: z.string().trim().min(2, 'Primary contact name is required.'),
  contactEmail: z
    .string()
    .trim()
    .min(1, 'Contact email is required.')
    .email('Enter a valid email address.'),
  contactPhone: z.string().trim().min(7, 'Enter a valid contact phone number.'),
  industry: z.string().trim().min(2, 'Industry is required.'),
  accountOwner: z.string().trim().min(2, 'Account owner is required.'),
  status: clientStatusSchema,
  city: z.string().trim(),
  notes: z.string().trim().max(400, 'Notes must be 400 characters or fewer.'),
})

export type ClientFormValues = z.infer<typeof clientFormSchema>
