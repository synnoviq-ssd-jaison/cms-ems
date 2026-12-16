import { supabase } from '@/lib/supabase'
import { getKolkataDateString } from '@/modules/crm/services/followups.service'
import type {
  ContractPayload,
  EmployeeFinancePayload,
  ExpensePayload,
  InvoicePayload,
  InvoiceStatus,
} from '@/modules/finance/schemas/finance.schemas'

export interface FinanceContractRecord {
  id: string
  project_id: string
  contract_val: number | null
  currency: string
  verified_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface FinanceInvoiceRecord {
  id: string
  project_id: string
  inv_no: string
  billed_amt: number
  paid_amt: number
  refund_amt: number
  currency: string
  issued_date: string
  due_date: string
  paid_date: string | null
  proof_url: string | null
  status: InvoiceStatus | string
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface FinanceExpenseRecord {
  id: string
  project_id: string | null
  category: string
  amount: number
  currency: string
  expense_date: string
  note: string | null
  is_direct: boolean
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface EmployeeFinanceRecord {
  user_id: string
  hourly_cost_rate: number
  currency: string
  updated_by: string | null
  updated_at: string
}

export interface AuditLogRecord {
  id: string
  actor_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  before_after_json: Record<string, unknown>
  ip_hash: string | null
  created_at: string
}

export interface FinanceSummary {
  totalContractValue: number
  totalInvoicedAmount: number
  totalReceivedPayments: number
  totalOutstandingPayments: number
  overdueInvoicesCount: number
  totalExpenses: number
  netCashFlow: number
}

export class FinanceModuleError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'FinanceModuleError'
    this.code = code
  }
}

export async function listContracts(): Promise<FinanceContractRecord[]> {
  const { data, error } = await supabase
    .from('finance_contracts')
    .select('id, project_id, contract_val, currency, verified_at, deleted_at, created_at, updated_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (error) {
    throw new FinanceModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as FinanceContractRecord[]
}

export async function createContract(input: ContractPayload): Promise<FinanceContractRecord> {
  const { data, error } = await supabase
    .from('finance_contracts')
    .insert({
      project_id: input.project_id,
      contract_val: input.contract_val,
      currency: input.currency ?? 'INR',
    })
    .select('id, project_id, contract_val, currency, verified_at, deleted_at, created_at, updated_at')
    .single()

  if (error || !data) {
    throw new FinanceModuleError('CREATE_FAILED', error?.message ?? 'Failed to create contract.')
  }
  return data as FinanceContractRecord
}

export async function archiveContract(id: string): Promise<void> {
  const { error } = await supabase
    .from('finance_contracts')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    throw new FinanceModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function listInvoices(): Promise<FinanceInvoiceRecord[]> {
  const { data, error } = await supabase
    .from('finance_invoices')
    .select(
      'id, project_id, inv_no, billed_amt, paid_amt, refund_amt, currency, issued_date, due_date, paid_date, proof_url, status, deleted_at, created_at, updated_at',
    )
    .is('deleted_at', null)
    .order('issued_date', { ascending: false })

  if (error) {
    throw new FinanceModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as FinanceInvoiceRecord[]
}

export async function createInvoice(input: InvoicePayload): Promise<FinanceInvoiceRecord> {
  const { data, error } = await supabase
    .from('finance_invoices')
    .insert({
      project_id: input.project_id,
      inv_no: input.inv_no.trim(),
      billed_amt: input.billed_amt,
      paid_amt: input.paid_amt ?? 0,
      refund_amt: input.refund_amt ?? 0,
      currency: input.currency ?? 'INR',
      issued_date: input.issued_date,
      due_date: input.due_date,
      paid_date: input.paid_date ?? null,
      proof_url: input.proof_url?.trim() || null,
      status: input.status ?? 'draft',
    })
    .select(
      'id, project_id, inv_no, billed_amt, paid_amt, refund_amt, currency, issued_date, due_date, paid_date, proof_url, status, deleted_at, created_at, updated_at',
    )
    .single()

  if (error || !data) {
    throw new FinanceModuleError('CREATE_FAILED', error?.message ?? 'Failed to create invoice.')
  }
  return data as FinanceInvoiceRecord
}

export async function archiveInvoice(id: string): Promise<void> {
  const { error } = await supabase
    .from('finance_invoices')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    throw new FinanceModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function listExpenses(): Promise<FinanceExpenseRecord[]> {
  const { data, error } = await supabase
    .from('finance_expenses')
    .select(
      'id, project_id, category, amount, currency, expense_date, note, is_direct, deleted_at, created_at, updated_at',
    )
    .is('deleted_at', null)
    .order('expense_date', { ascending: false })

  if (error) {
    throw new FinanceModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as FinanceExpenseRecord[]
}

export async function createExpense(input: ExpensePayload): Promise<FinanceExpenseRecord> {
  const { data, error } = await supabase
    .from('finance_expenses')
    .insert({
      project_id: input.project_id ?? null,
      category: input.category.trim(),
      amount: input.amount,
      currency: input.currency ?? 'INR',
      expense_date: input.expense_date,
      note: input.note?.trim() || null,
      is_direct: input.is_direct ?? true,
    })
    .select(
      'id, project_id, category, amount, currency, expense_date, note, is_direct, deleted_at, created_at, updated_at',
    )
    .single()

  if (error || !data) {
    throw new FinanceModuleError('CREATE_FAILED', error?.message ?? 'Failed to create expense.')
  }
  return data as FinanceExpenseRecord
}

export async function archiveExpense(id: string): Promise<void> {
  const { error } = await supabase
    .from('finance_expenses')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    throw new FinanceModuleError('ARCHIVE_FAILED', error.message)
  }
}

export async function listEmployeeFinance(): Promise<EmployeeFinanceRecord[]> {
  const { data, error } = await supabase
    .from('employee_finance_meta')
    .select('user_id, hourly_cost_rate, currency, updated_by, updated_at')
    .order('updated_at', { ascending: false })

  if (error) {
    throw new FinanceModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as EmployeeFinanceRecord[]
}

export async function upsertEmployeeFinance(
  input: EmployeeFinancePayload,
): Promise<EmployeeFinanceRecord> {
  const { data, error } = await supabase
    .from('employee_finance_meta')
    .upsert({
      user_id: input.user_id,
      hourly_cost_rate: input.hourly_cost_rate,
      currency: input.currency ?? 'INR',
    })
    .select('user_id, hourly_cost_rate, currency, updated_by, updated_at')
    .single()

  if (error || !data) {
    throw new FinanceModuleError('UPDATE_FAILED', error?.message ?? 'Failed to save employee finance.')
  }
  return data as EmployeeFinanceRecord
}

export async function listFinanceAuditLogs(): Promise<AuditLogRecord[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('id, actor_id, action, entity_type, entity_id, before_after_json, ip_hash, created_at')
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    throw new FinanceModuleError('FETCH_FAILED', error.message)
  }
  return (data ?? []) as AuditLogRecord[]
}

export function calculateFinanceSummary(
  contracts: FinanceContractRecord[],
  invoices: FinanceInvoiceRecord[],
  expenses: FinanceExpenseRecord[],
  now: Date = new Date(),
): FinanceSummary {
  const todayStr = getKolkataDateString(now)

  const totalContractValue = contracts
    .filter((c) => c.deleted_at === null)
    .reduce((sum, c) => sum + Number(c.contract_val ?? 0), 0)

  let totalInvoicedAmount = 0
  let totalReceivedPayments = 0
  let totalOutstandingPayments = 0
  let overdueInvoicesCount = 0

  for (const inv of invoices) {
    if (inv.deleted_at !== null || inv.status === 'cancelled') {
      continue
    }
    const billed = Number(inv.billed_amt ?? 0)
    const paid = Number(inv.paid_amt ?? 0)
    const refund = Number(inv.refund_amt ?? 0)
    const netPaid = Math.max(0, paid - refund)
    const outstanding = Math.max(0, billed - netPaid)

    totalInvoicedAmount += billed
    totalReceivedPayments += netPaid
    totalOutstandingPayments += outstanding

    if (outstanding > 0 && inv.due_date < todayStr) {
      overdueInvoicesCount += 1
    }
  }

  const totalExpenses = expenses
    .filter((e) => e.deleted_at === null)
    .reduce((sum, e) => sum + Number(e.amount ?? 0), 0)

  return {
    totalContractValue: Number(totalContractValue.toFixed(2)),
    totalInvoicedAmount: Number(totalInvoicedAmount.toFixed(2)),
    totalReceivedPayments: Number(totalReceivedPayments.toFixed(2)),
    totalOutstandingPayments: Number(totalOutstandingPayments.toFixed(2)),
    overdueInvoicesCount,
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netCashFlow: Number((totalReceivedPayments - totalExpenses).toFixed(2)),
  }
}

export async function updateContract(
  id: string,
  input: Partial<ContractPayload>,
): Promise<FinanceContractRecord> {
  const { data, error } = await supabase
    .from('finance_contracts')
    .update({
      ...(input.project_id !== undefined ? { project_id: input.project_id } : {}),
      ...(input.contract_val !== undefined ? { contract_val: input.contract_val } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
    })
    .eq('id', id)
    .is('deleted_at', null)
    .select('*')
    .single();

  if (error) {
    throw new FinanceModuleError('CONTRACT_UPDATE_FAILED', error.message);
  }
  return data as FinanceContractRecord;
}

export async function updateInvoice(
  id: string,
  input: Partial<InvoicePayload>,
): Promise<FinanceInvoiceRecord> {
  const { data, error } = await supabase
    .from('finance_invoices')
    .update({
      ...(input.project_id !== undefined ? { project_id: input.project_id } : {}),
      ...(input.inv_no !== undefined ? { inv_no: input.inv_no.trim() } : {}),
      ...(input.billed_amt !== undefined ? { billed_amt: input.billed_amt } : {}),
      ...(input.paid_amt !== undefined ? { paid_amt: input.paid_amt } : {}),
      ...(input.refund_amt !== undefined ? { refund_amt: input.refund_amt } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.issued_date !== undefined ? { issued_date: input.issued_date } : {}),
      ...(input.due_date !== undefined ? { due_date: input.due_date } : {}),
      ...(input.paid_date !== undefined ? { paid_date: input.paid_date } : {}),
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new FinanceModuleError('INVOICE_UPDATE_FAILED', error.message);
  }
  return data as FinanceInvoiceRecord;
}

export async function updateExpense(
  id: string,
  input: Partial<ExpensePayload>,
): Promise<FinanceExpenseRecord> {
  const { data, error } = await supabase
    .from('finance_expenses')
    .update({
      ...(input.project_id !== undefined ? { project_id: input.project_id } : {}),
      ...(input.category !== undefined ? { category: input.category.trim() } : {}),
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.expense_date !== undefined ? { expense_date: input.expense_date } : {}),
      ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
      ...(input.is_direct !== undefined ? { is_direct: input.is_direct } : {}),
    })
    .eq('id', id)
    .is('deleted_at', null)
    .select('*')
    .single();

  if (error) {
    throw new FinanceModuleError('EXPENSE_UPDATE_FAILED', error.message);
  }
  return data as FinanceExpenseRecord;
}
