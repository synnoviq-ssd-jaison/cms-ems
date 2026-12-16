import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

import {
  FinanceModuleError,
  updateContract,
  updateExpense,
  updateInvoice,
} from '@/modules/finance/services/finance.service';

describe('finance update operations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates a contract and returns the updated record', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: { id: 'c-1', project_id: 'p-1', contract_val: 75000, currency: 'INR' },
      error: null,
    });
    const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
    const mockIs = vi.fn().mockReturnValue({ select: mockSelect });
    const mockEq = vi.fn().mockReturnValue({ is: mockIs });
    const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ update: mockUpdate });

    const updated = await updateContract('c-1', { contract_val: 75000 });
    expect(mockFrom).toHaveBeenCalledWith('finance_contracts');
    expect(updated.contract_val).toBe(75000);
  });

  it('updates an invoice and throws FinanceModuleError on failure', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: { id: 'i-1', inv_no: 'INV-01', billed_amt: 25000, paid_amt: 10000 },
      error: null,
    });
    const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
    const mockIs = vi.fn().mockReturnValue({ select: mockSelect });
    const mockEq = vi.fn().mockReturnValue({ select: mockSelect, is: mockIs });
    const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ update: mockUpdate });

    const updated = await updateInvoice('i-1', { paid_amt: 10000 });
    expect(mockFrom).toHaveBeenCalledWith('finance_invoices');
    expect(updated.paid_amt).toBe(10000);

    mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'RLS denied' } });
    await expect(updateExpense('e-1', { amount: 500 })).rejects.toThrow(FinanceModuleError);
  });
});
