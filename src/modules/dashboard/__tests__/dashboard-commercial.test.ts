import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

import { CommercialSubmissionsError } from '@/modules/finance/services/commercial-submissions.service';
import { fetchCommercialReport } from '@/modules/reports/services/reports.service';

describe('role-based commercial data source and error propagation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses director_submissions RPC for director without querying commercial_submissions directly', async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          id: 'sub-dir-1',
          submitter_id: 'emp-1',
          title: 'Cloud Vendor Annual Plan',
          status: 'pending',
          saved_at: '2026-12-16T04:00:00Z',
          project_id: null,
          evidence_url: null,
          verified_amount: null,
          reviewed_by: null,
          reviewed_at: null,
          decision_note: null,
          updated_at: '2026-12-16T04:00:00Z',
        },
        {
          id: 'sub-dir-2',
          submitter_id: 'emp-2',
          title: 'Security Audit',
          status: 'approved',
          saved_at: '2026-12-15T08:00:00Z',
          project_id: null,
          evidence_url: null,
          verified_amount: 45000,
          reviewed_by: 'dir-1',
          reviewed_at: '2026-12-15T09:00:00Z',
          decision_note: 'Approved',
          updated_at: '2026-12-15T09:00:00Z',
        },
      ],
      error: null,
    });

    const summary = await fetchCommercialReport('director', 'dir-1', { preset: 'month' });

    expect(mockRpc).toHaveBeenCalledWith('director_submissions');
    expect(mockFrom).not.toHaveBeenCalled();
    expect(summary.totalSubmissions).toBe(2);
    expect(summary.pendingCount).toBe(1);
    expect(summary.approvedCount).toBe(1);
  });

  it.each(['system_manager', 'dept_lead', 'employee'] as const)(
    'uses own commercial_submissions query for %s and never invokes director_submissions RPC',
    async (role) => {
      const mockOrder = vi.fn().mockResolvedValue({
        data: [
          {
            id: `sub-${role}-1`,
            submitter_id: `${role}-id`,
            title: 'Vendor Quote',
            status: 'pending',
            saved_at: '2026-12-16T05:00:00Z',
            project_id: null,
            evidence_url: null,
            verified_amount: null,
            reviewed_by: null,
            reviewed_at: null,
            decision_note: null,
            updated_at: '2026-12-16T05:00:00Z',
          },
        ],
        error: null,
      });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockFrom.mockReturnValue({ select: mockSelect });

      const summary = await fetchCommercialReport(role, `${role}-id`, { preset: 'month' });

      expect(mockRpc).not.toHaveBeenCalled();
      expect(mockFrom).toHaveBeenCalledWith('commercial_submissions');
      expect(mockEq).toHaveBeenCalledWith('submitter_id', `${role}-id`);
      expect(summary.totalSubmissions).toBe(1);
      expect(summary.pendingCount).toBe(1);
    },
  );

  it('propagates permission denial for system_manager instead of returning silent zero counts', async () => {
    const mockOrder = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'permission denied for table commercial_submissions' },
    });
    const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ select: mockSelect });

    await expect(
      fetchCommercialReport('system_manager', 'sm-id', { preset: 'month' }),
    ).rejects.toThrow(CommercialSubmissionsError);
  });
});
