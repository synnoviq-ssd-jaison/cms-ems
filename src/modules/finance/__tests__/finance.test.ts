import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  contractSchema,
  expenseSchema,
  invoiceSchema,
} from '@/modules/finance/schemas/finance.schemas'
import {
  FinanceModuleError,
  archiveContract,
  archiveExpense,
  archiveInvoice,
  calculateFinanceSummary,
  createContract,
  createInvoice,
  listContracts,
  type FinanceContractRecord,
  type FinanceExpenseRecord,
  type FinanceInvoiceRecord,
} from '@/modules/finance/services/finance.service'
import useFinanceSource from '@/modules/finance/hooks/useFinance.ts?raw'

const mockOrder = vi.fn()
const mockSingle = vi.fn()
const mockEq = vi.fn()
const mockUpdate = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        is: () => ({
          order: (...args: unknown[]) => mockOrder(...args),
        }),
      }),
      insert: () => ({
        select: () => ({
          single: (...args: unknown[]) => mockSingle(...args),
        }),
      }),
      update: (...args: unknown[]) => {
        mockUpdate(...args)
        return {
          eq: (...eqArgs: unknown[]) => mockEq(...eqArgs),
        }
      },
    }),
  },
}))

const PROJECT_ID = '550e8400-e29b-41d4-a716-446655440000'

describe('finance module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockOrder.mockResolvedValue({ data: [], error: null })
    mockSingle.mockResolvedValue({ data: { id: 'fin-1' }, error: null })
    mockEq.mockResolvedValue({ error: null })
  })

  it('validates contract, invoice (due_date >= issued_date), and expense schemas', () => {
    expect(
      contractSchema.safeParse({ project_id: PROJECT_ID, contract_val: 100000 }).success,
    ).toBe(true)

    expect(
      invoiceSchema.safeParse({
        project_id: PROJECT_ID,
        inv_no: 'INV-001',
        billed_amt: 50000,
        issued_date: '2026-12-10',
        due_date: '2026-12-20',
      }).success,
    ).toBe(true)

    expect(
      invoiceSchema.safeParse({
        project_id: PROJECT_ID,
        inv_no: 'INV-002',
        billed_amt: 50000,
        issued_date: '2026-12-20',
        due_date: '2026-12-10',
      }).success,
    ).toBe(false)

    expect(
      expenseSchema.safeParse({
        category: 'Software',
        amount: 2500,
        expense_date: '2026-12-14',
      }).success,
    ).toBe(true)
  })

  it('calculates contract value, invoiced, received, outstanding, overdue, and cash flow', () => {
    const now = new Date('2026-12-14T12:00:00+05:30')
    const contracts = [{ contract_val: 100000, deleted_at: null }] as FinanceContractRecord[]
    const invoices = [
      {
        billed_amt: 60000,
        paid_amt: 40000,
        refund_amt: 5000,
        due_date: '2026-12-10',
        status: 'partial',
        deleted_at: null,
      },
      {
        billed_amt: 20000,
        paid_amt: 20000,
        refund_amt: 0,
        due_date: '2026-12-20',
        status: 'paid',
        deleted_at: null,
      },
    ] as FinanceInvoiceRecord[]
    const expenses = [{ amount: 15000, deleted_at: null }] as FinanceExpenseRecord[]

    expect(calculateFinanceSummary(contracts, invoices, expenses, now)).toEqual({
      totalContractValue: 100000,
      totalInvoicedAmount: 80000,
      totalReceivedPayments: 55000,
      totalOutstandingPayments: 25000,
      overdueInvoicesCount: 1,
      totalExpenses: 15000,
      netCashFlow: 40000,
    })
  })

  it('creates and archives finance records without chaining select()', async () => {
    await createContract({ project_id: PROJECT_ID, contract_val: 100000 })
    await createInvoice({
      project_id: PROJECT_ID,
      inv_no: 'INV-001',
      billed_amt: 50000,
      issued_date: '2026-12-10',
      due_date: '2026-12-20',
    })

    await archiveContract('c-1')
    await archiveInvoice('i-1')
    await archiveExpense('e-1')
    expect(mockUpdate).toHaveBeenCalledTimes(3)
  })

  it('throws FinanceModuleError on unauthorized/database errors', async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'RLS denied' } })
    await expect(listContracts()).rejects.toBeInstanceOf(FinanceModuleError)
  })

  it('invalidates Dashboard/Reports finance query cache on all finance mutations', () => {
    expect(useFinanceSource).toContain("const FINANCE_REPORT_KEY = ['reports', 'finance'] as const")
    expect(useFinanceSource).toContain('queryClient.invalidateQueries({ queryKey: FINANCE_REPORT_KEY })')
    const invalidationCalls = useFinanceSource.match(/invalidateFinanceCaches\(queryClient\)/g) ?? []
    expect(invalidationCalls).toHaveLength(10)
  })
})
