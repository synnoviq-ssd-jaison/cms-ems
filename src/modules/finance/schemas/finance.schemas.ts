import { z } from 'zod'

export const invoiceStatusSchema = z.enum([
  'draft',
  'sent',
  'paid',
  'partial',
  'overdue',
  'cancelled',
])

export type InvoiceStatus = z.infer<typeof invoiceStatusSchema>

export const contractSchema = z.object({
  project_id: z.string().uuid('Valid project ID is required.'),
  contract_val: z.number().min(0, 'Contract value must be non-negative.').nullable(),
  currency: z.string().trim().length(3).default('INR'),
})

export const invoiceSchema = z
  .object({
    project_id: z.string().uuid('Valid project ID is required.'),
    inv_no: z.string().trim().min(1, 'Invoice number is required.'),
    billed_amt: z.number().min(0, 'Billed amount must be non-negative.'),
    paid_amt: z.number().min(0).default(0),
    refund_amt: z.number().min(0).default(0),
    currency: z.string().trim().length(3).default('INR'),
    issued_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Issued date must be YYYY-MM-DD.'),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD.'),
    paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    proof_url: z.string().trim().url('Enter a valid URL.').nullable().optional(),
    status: invoiceStatusSchema.default('draft'),
  })
  .refine((data) => data.due_date >= data.issued_date, {
    message: 'Due date must be on or after issued date.',
    path: ['due_date'],
  })

export const expenseSchema = z.object({
  project_id: z.string().uuid().nullable().optional(),
  category: z.string().trim().min(2, 'Category is required.'),
  amount: z.number().min(0.01, 'Amount must be greater than 0.'),
  currency: z.string().trim().length(3).default('INR'),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expense date must be YYYY-MM-DD.'),
  note: z.string().trim().nullable().optional(),
  is_direct: z.boolean().default(true),
})

export const employeeFinanceSchema = z.object({
  user_id: z.string().uuid('Valid user ID is required.'),
  hourly_cost_rate: z.number().min(0, 'Hourly cost rate must be non-negative.'),
  currency: z.string().trim().length(3).default('INR'),
})

export type ContractPayload = z.input<typeof contractSchema>
export type InvoicePayload = z.input<typeof invoiceSchema>
export type ExpensePayload = z.input<typeof expenseSchema>
export type EmployeeFinancePayload = z.input<typeof employeeFinanceSchema>
