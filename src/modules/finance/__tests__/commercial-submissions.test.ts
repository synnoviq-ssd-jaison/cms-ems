import { beforeEach, describe, expect, it, vi } from 'vitest';
import directorCommercialPageSource from '@/modules/finance/pages/DirectorCommercialSubmissionsPage.tsx?raw';
import myCommercialPageSource from '@/modules/finance/pages/MyCommercialSubmissionsPage.tsx?raw';
import {
  createCommercialSubmissionSchema,
  reviewCommercialSchema,
} from '@/modules/finance/schemas/commercial-submissions.schemas';
import {
  validateCreateCommercialSubmissionInput,
  validateReviewCommercialSubmissionInput,
} from '@/modules/finance/utils/commercial-helpers';

const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

import {
  CommercialSubmissionsError,
  createCommercialSubmission,
  listDirectorSubmissions,
  listMyCommercialSubmissions,
  reviewCommercialSubmission,
} from '@/modules/finance/services/commercial-submissions.service';

describe('commercial submissions schemas and service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates createCommercialSubmissionSchema', () => {
    const valid = createCommercialSubmissionSchema.safeParse({
      title: 'Cloud Hosting Renewal',
      project_id: '550e8400-e29b-41d4-a716-446655440000',
      evidence_url: 'https://example.com/invoice.pdf',
    });
    expect(valid.success).toBe(true);

    const invalid = createCommercialSubmissionSchema.safeParse({
      title: 'A',
      evidence_url: 'not-a-url',
    });
    expect(invalid.success).toBe(false);
  });

  it('validates reviewCommercialSchema', () => {
    const valid = reviewCommercialSchema.safeParse({
      submission: '550e8400-e29b-41d4-a716-446655440000',
      decision: 'approved',
      amount: 12500,
      project: null,
      note: 'Verified with vendor quote',
    });
    expect(valid.success).toBe(true);

    const negativeAmount = reviewCommercialSchema.safeParse({
      submission: '550e8400-e29b-41d4-a716-446655440000',
      decision: 'rejected',
      amount: -10,
    });
    expect(negativeAmount.success).toBe(false);
  });

  it('lists own commercial submissions ordered by saved_at desc', async () => {
    const mockOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'sub-1',
          submitter_id: 'user-1',
          title: 'Vendor Renewal',
          status: 'pending',
          saved_at: '2026-12-14T10:00:00Z',
          project_id: null,
          evidence_url: null,
          verified_amount: null,
          reviewed_by: null,
          reviewed_at: null,
          decision_note: null,
          updated_at: '2026-12-14T10:00:00Z',
        },
      ],
      error: null,
    });
    const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ select: mockSelect });

    const rows = await listMyCommercialSubmissions('user-1');
    expect(mockFrom).toHaveBeenCalledWith('commercial_submissions');
    expect(mockEq).toHaveBeenCalledWith('submitter_id', 'user-1');
    expect(mockOrder).toHaveBeenCalledWith('saved_at', { ascending: false });
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('Vendor Renewal');
  });

  it('creates a commercial submission for the authenticated user', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'sub-2',
        submitter_id: 'user-1',
        title: 'Design Retainer',
        status: 'pending',
        saved_at: '2026-12-14T11:00:00Z',
        project_id: null,
        evidence_url: 'https://example.com/quote',
        verified_amount: null,
        reviewed_by: null,
        reviewed_at: null,
        decision_note: null,
        updated_at: '2026-12-14T11:00:00Z',
      },
      error: null,
    });
    const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
    const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
    mockFrom.mockReturnValue({ insert: mockInsert });

    const created = await createCommercialSubmission('user-1', {
      title: 'Design Retainer',
      project_id: null,
      evidence_url: 'https://example.com/quote',
    });

    expect(mockInsert).toHaveBeenCalledWith({
      submitter_id: 'user-1',
      title: 'Design Retainer',
      submission_type: 'proposal',
      requested_amount: null,
      project_id: null,
      evidence_url: 'https://example.com/quote',
    });
    expect(created.id).toBe('sub-2');
  });

  it('lists director submissions via director_submissions RPC', async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          id: 'sub-3',
          submitter_id: 'user-2',
          title: 'Enterprise License',
          status: 'pending',
          saved_at: '2026-12-14T12:00:00Z',
          project_id: null,
          evidence_url: null,
          verified_amount: null,
          reviewed_by: null,
          reviewed_at: null,
          decision_note: null,
          updated_at: '2026-12-14T12:00:00Z',
        },
      ],
      error: null,
    });

    const rows = await listDirectorSubmissions();
    expect(mockRpc).toHaveBeenCalledWith('director_submissions');
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('sub-3');
  });

  it('calls review_commercial RPC with exact verified parameter names', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });

    await reviewCommercialSubmission({
      submission: '550e8400-e29b-41d4-a716-446655440000',
      decision: 'approved',
      amount: 50000,
      project: '660e8400-e29b-41d4-a716-446655440000',
      note: 'Approved for Q2',
    });

    expect(mockRpc).toHaveBeenCalledWith('review_commercial', {
      submission: '550e8400-e29b-41d4-a716-446655440000',
      decision: 'approved',
      amount: 50000,
      project: '660e8400-e29b-41d4-a716-446655440000',
      note: 'Approved for Q2',
    });
  });

  it('throws CommercialSubmissionsError when RPC fails', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'Only Director can review commercial submissions' },
    });

    await expect(
      reviewCommercialSubmission({
        submission: '550e8400-e29b-41d4-a716-446655440000',
        decision: 'rejected',
        amount: 0,
        project: null,
        note: 'Insufficient evidence',
      }),
    ).rejects.toThrow(CommercialSubmissionsError);
  });

  it('validates commercial submission and review forms client-side and maps readable labels (Priority 4)', () => {
    expect(
      validateCreateCommercialSubmissionInput({
        title: 'A',
        project_id: '',
        evidence_url: '',
      }),
    ).toMatchObject({ ok: false });

    expect(
      validateCreateCommercialSubmissionInput({
        title: 'Q3 Licensing Renewal',
        project_id: '',
        evidence_url: 'invalid-url',
      }),
    ).toMatchObject({ ok: false });

    expect(
      validateCreateCommercialSubmissionInput({
        title: 'Q3 Licensing Renewal',
        project_id: '550e8400-e29b-41d4-a716-446655440000',
        evidence_url: 'https://example.test/invoice.pdf',
      }),
    ).toEqual({
      ok: true,
      data: {
        title: 'Q3 Licensing Renewal',
        submission_type: 'proposal',
        requested_amount: null,
        project_id: '550e8400-e29b-41d4-a716-446655440000',
        evidence_url: 'https://example.test/invoice.pdf',
      },
    });

    expect(
      validateCreateCommercialSubmissionInput({
        title: 'Travel Advance',
        submission_type: 'money_request',
        requested_amount_text: '',
      }).ok,
    ).toBe(false);

    expect(
      validateCreateCommercialSubmissionInput({
        title: 'Travel Advance',
        submission_type: 'money_request',
        requested_amount_text: '2500',
      }),
    ).toEqual({
      ok: true,
      data: {
        title: 'Travel Advance',
        submission_type: 'money_request',
        requested_amount: 2500,
        project_id: null,
        evidence_url: null,
      },
    });

    expect(
      validateReviewCommercialSubmissionInput({
        submission: '550e8400-e29b-41d4-a716-446655440000',
        decision: 'approved',
        amountText: '-5',
        project: '',
        note: '',
      }),
    ).toMatchObject({ ok: false });

    expect(
      validateReviewCommercialSubmissionInput({
        submission: '550e8400-e29b-41d4-a716-446655440000',
        decision: 'approved',
        amountText: '25000',
        project: '',
        note: 'Verified quote',
      }),
    ).toMatchObject({
      ok: true,
      data: {
        amount: 25000,
        project: null,
        note: 'Verified quote',
      },
    });

    expect(myCommercialPageSource).toContain('validateCreateCommercialSubmissionInput');
    expect(myCommercialPageSource).toContain('useProjects');
    expect(directorCommercialPageSource).toContain('validateReviewCommercialSubmissionInput');
    expect(directorCommercialPageSource).toContain('useDirectoryEmployees');
    expect(directorCommercialPageSource).toContain('useProjects');
  });
});
