import { describe, expect, it } from 'vitest';
import { computeTimeLogReport } from '@/modules/reports/services/reports.service';

describe('time log aggregation edge cases', () => {
  it('prevents negative durations when ended_at is before started_at', () => {
    const report = computeTimeLogReport(
      [
        {
          id: 'tl-neg',
          user_id: 'u1',
          started_at: '2026-12-10T12:00:00Z',
          ended_at: '2026-12-10T10:00:00Z',
          verified_at: null,
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-31' },
    );

    expect(report.totalRecordedHours).toBe(0);
    expect(report.verifiedHours).toBe(0);
  });

  it('separates verified and unverified finalized hours', () => {
    const report = computeTimeLogReport(
      [
        {
          id: 'tl-v',
          user_id: 'u1',
          started_at: '2026-12-10T09:00:00Z',
          ended_at: '2026-12-10T11:00:00Z',
          verified_at: '2026-12-10T12:00:00Z',
        } as never,
        {
          id: 'tl-u',
          user_id: 'u1',
          started_at: '2026-12-10T13:00:00Z',
          ended_at: '2026-12-10T14:30:00Z',
          verified_at: null,
        } as never,
      ],
      { preset: 'custom', startDate: '2026-12-01', endDate: '2026-12-31' },
    );

    expect(report.totalRecordedHours).toBe(3.5);
    expect(report.verifiedHours).toBe(2);
    expect(report.unverifiedHours).toBe(1.5);
  });
});
