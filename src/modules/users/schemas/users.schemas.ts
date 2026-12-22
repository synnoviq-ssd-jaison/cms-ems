import { z } from 'zod'

export const userRoleSchema = z.enum(['director', 'system_manager', 'dept_lead', 'employee'])

export const genderCategorySchema = z.enum(['male', 'female']).nullable().optional()

export const inviteEmployeeSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  role: userRoleSchema,
  department: z.string().trim().min(1, 'Department is required'),
  daily_capacity_hrs: z.number().min(1, 'Minimum 1 hour').max(24, 'Maximum 24 hours'),
  gender_category: z.enum(['male', 'female'], { message: 'Gender category is required' }),
})

export const updateEmployeeSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  department: z.string().trim().min(1, 'Department is required'),
  daily_capacity_hrs: z.number().min(1, 'Minimum 1 hour').max(24, 'Maximum 24 hours'),
  is_active: z.boolean(),
  gender_category: genderCategorySchema,
})

export const setUserRoleSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  role: userRoleSchema,
})

export type InviteEmployeeFormValues = z.infer<typeof inviteEmployeeSchema>
export type UpdateEmployeeFormValues = z.infer<typeof updateEmployeeSchema>
export type SetUserRoleFormValues = z.infer<typeof setUserRoleSchema>
