import { describe, expect, it } from 'vitest'
import {
  calculateMonthlyPaidUnpaidAllocation,
  countLeaveDaysInclusive,
  meetsAdvanceNoticePolicy,
} from '@/modules/leaves/utils/leave-policy'

describe('leave policy rules', () => {
  it('enforces 24-hour advance notice in Asia/Kolkata for non-sick leave and exempts sick leave', () => {
    // 2026-12-19 10:00 IST
    const now = new Date('2026-12-19T04:30:00Z')
    // Less than 24h before 2026-12-20 00:00 IST
    expect(meetsAdvanceNoticePolicy('2026-12-20', 'annual', now)).toBe(false)
    // Sick leave exempt
    expect(meetsAdvanceNoticePolicy('2026-12-20', 'sick', now)).toBe(true)
    // More than 24h before 2026-12-21 00:00 IST
    expect(meetsAdvanceNoticePolicy('2026-12-21', 'annual', now)).toBe(true)
  })

  it('allocates max 2 paid days per calendar month and splits partially paid / cross-month requests', () => {
    expect(countLeaveDaysInclusive('2026-12-20', '2026-12-22')).toBe(3)

    // 1 paid day already used in Dec -> 3-day request gets 1 paid + 2 unpaid
    expect(
      calculateMonthlyPaidUnpaidAllocation('2026-12-20', '2026-12-22', {
        '2026-12': 1,
      }),
    ).toEqual({
      requestedDays: 3,
      paidDays: 1,
      unpaidDays: 2,
      classification: 'partially_paid',
    })

    // 2 paid days already used in Dec -> Dec days unpaid, Jan days paid (up to 2)
    expect(
      calculateMonthlyPaidUnpaidAllocation('2026-12-30', '2027-01-02', {
        '2026-12': 2,
      }),
    ).toEqual({
      requestedDays: 4,
      paidDays: 2,
      unpaidDays: 2,
      classification: 'partially_paid',
    })
  })
})
