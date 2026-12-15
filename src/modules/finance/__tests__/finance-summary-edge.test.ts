import { describe, expect, it } from 'vitest';
import { calculateFinanceSummary } from '@/modules/finance/services/finance.service';

describe('finance summary edge cases', () => {
  it('returns zero totals for empty financial datasets', () => {
    const summary = calculateFinanceSummary([], [], []);
    expect(summary.totalContractValue).toBe(0);
    expect(summary.totalInvoicedAmount).toBe(0);
    expect(summary.totalReceivedPayments).toBe(0);
    expect(summary.totalOutstandingPayments).toBe(0);
    expect(summary.overdueInvoicesCount).toBe(0);
    expect(summary.totalExpenses).toBe(0);
    expect(summary.netCashFlow).toBe(0);
  });

  it('calculates net cash flow and outstanding payments with decimal precision', () => {
    const summary = calculateFinanceSummary(
      [{ contract_val: 100000.5, deleted_at: null } as never],
      [
        {
          billed_amt: 50000.25,
          paid_amt: 20000.1,
          refund_amt: 0,
          due_date: '2026-12-01',
          deleted_at: null,
        } as never,
      ],
      [{ amount: 5000.05, deleted_at: null } as never],
    );

    expect(summary.totalContractValue).toBeCloseTo(100000.5, 2);
    expect(summary.totalInvoicedAmount).toBeCloseTo(50000.25, 2);
    expect(summary.totalReceivedPayments).toBeCloseTo(20000.1, 2);
    expect(summary.totalOutstandingPayments).toBeCloseTo(30000.15, 2);
    expect(summary.totalExpenses).toBeCloseTo(5000.05, 2);
    expect(summary.netCashFlow).toBeCloseTo(15000.05, 2);
  });
});
