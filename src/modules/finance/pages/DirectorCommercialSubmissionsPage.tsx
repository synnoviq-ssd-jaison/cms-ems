import { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, Search, XCircle } from 'lucide-react';
import { useProjects } from '@/modules/projects';
import { formatId, ID_PREFIXES } from '@/utils/formatId';
import { AttachmentUploader } from '@/components/shared/AttachmentUploader';
import { useDirectoryEmployees } from '@/modules/users/hooks/useEmployeeDirectory';
import {
  useDirectorSubmissions,
  useReviewCommercialSubmissionMutation,
} from '../hooks/useCommercialSubmissions';
import type { CommercialSubmissionRecord } from '../services/commercial-submissions.service';
import type { CommercialDecision, CommercialStatus } from '../schemas/commercial-submissions.schemas';
import { validateReviewCommercialSubmissionInput } from '../utils/commercial-helpers';

const STATUS_BADGE_CLASS: Record<CommercialStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

function formatDateTime(value: string | null): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}

function formatInr(amount: number | null): string {
  if (amount === null || Number.isNaN(amount)) {
    return '—';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function DirectorCommercialSubmissionsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CommercialStatus>('pending');
  const [reviewTarget, setReviewTarget] = useState<CommercialSubmissionRecord | null>(null);
  const [viewTarget, setViewTarget] = useState<CommercialSubmissionRecord | null>(null);
  const [decision, setDecision] = useState<CommercialDecision>('approved');
  const [amount, setAmount] = useState('');
  const [projectId, setProjectId] = useState('');
  const [note, setNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const submissionsQuery = useDirectorSubmissions(true);
  const reviewMutation = useReviewCommercialSubmissionMutation();
  const directoryQuery = useDirectoryEmployees({});
  const projectsQuery = useProjects();

  const rows = useMemo(() => submissionsQuery.data ?? [], [submissionsQuery.data]);
  const employeesById = useMemo(
    () => new Map((directoryQuery.data ?? []).map((emp) => [emp.id, emp.full_name])),
    [directoryQuery.data],
  );
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const projectsById = useMemo(
    () => new Map(projects.map((project) => [project.id, project.name])),
    [projects],
  );

  const counts = useMemo(() => {
    return rows.reduce(
      (acc, item) => {
        acc[item.status] += 1;
        return acc;
      },
      { pending: 0, approved: 0, rejected: 0 },
    );
  }, [rows]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!term) {
        return true;
      }
      const submitterName = employeesById.get(item.submitter_id) ?? '';
      const projectName = item.project_id ? (projectsById.get(item.project_id) ?? '') : '';
      return (
        item.title.toLowerCase().includes(term) ||
        submitterName.toLowerCase().includes(term) ||
        item.submitter_id.toLowerCase().includes(term) ||
        projectName.toLowerCase().includes(term) ||
        (item.decision_note ?? '').toLowerCase().includes(term)
      );
    });
  }, [rows, search, statusFilter, employeesById, projectsById]);

  const openReviewModal = (item: CommercialSubmissionRecord, nextDecision: CommercialDecision) => {
    setViewTarget(null);
    setReviewTarget(item);
    setDecision(nextDecision);
    const defaultAmount =
      item.verified_amount !== null
        ? String(item.verified_amount)
        : item.requested_amount !== null && item.requested_amount !== undefined
          ? String(item.requested_amount)
          : '';
    setAmount(defaultAmount);
    setProjectId(item.project_id ?? '');
    setNote(item.decision_note ?? '');
    setActionError(null);
    setActionSuccess(null);
  };

  const handleReviewSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reviewTarget) {
      return;
    }
    setActionError(null);
    setActionSuccess(null);

    const validation = validateReviewCommercialSubmissionInput({
      submission: reviewTarget.id,
      decision,
      amountText: amount,
      project: projectId,
      note,
    });
    if (!validation.ok) {
      setActionError(validation.message);
      return;
    }

    try {
      await reviewMutation.mutateAsync(validation.data);
      setActionSuccess(`Submission "${reviewTarget.title}" marked as ${decision}.`);
      setReviewTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to review submission.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Commercial Submissions Review</h1>
        <p className="mt-1 text-sm text-slate-600">
          Director-only review queue for employee commercial submissions.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Pending Review</p>
          <p className="mt-1 text-2xl font-semibold text-amber-700">{counts.pending}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Approved</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700">{counts.approved}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Rejected</p>
          <p className="mt-1 text-2xl font-semibold text-rose-700">{counts.rejected}</p>
        </div>
      </div>

      {actionSuccess ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionSuccess}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, submitter ID, or note..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CommercialStatus)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
        >
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All Statuses</option>
        </select>
      </div>

      {submissionsQuery.isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading commercial submissions...
        </div>
      ) : submissionsQuery.isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {submissionsQuery.error instanceof Error
            ? submissionsQuery.error.message
            : 'Unable to load commercial submissions.'}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No commercial submissions match the current filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Submitter</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Verified Amount</th>
                <th className="px-4 py-3">Submitted At</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                      <span>{item.title}</span>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          item.submission_type === 'money_request'
                            ? 'border-sky-200 bg-sky-50 text-sky-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {item.submission_type === 'money_request' ? 'Money Request' : 'Proposal'}
                      </span>
                    </div>
                    {item.evidence_url ? (
                      <a
                        href={item.evidence_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-600 underline"
                      >
                        Evidence
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900" title={item.submitter_id}>
                      {employeesById.get(item.submitter_id) ?? formatId(item.submitter_id, ID_PREFIXES.EMPLOYEE)}
                    </div>
                    {item.project_id ? (
                      <div className="text-xs text-slate-500" title={item.project_id}>
                        Project: {projectsById.get(item.project_id) ?? formatId(item.project_id, ID_PREFIXES.PROJECT)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE_CLASS[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>{formatInr(item.verified_amount)}</div>
                    {item.requested_amount !== null && item.requested_amount !== undefined ? (
                      <div className="text-[11px] text-slate-500">
                        Requested: {formatInr(item.requested_amount)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(item.saved_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTarget(null);
                          setViewTarget(item);
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openReviewModal(item, 'approved')}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => openReviewModal(item, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewTarget ? (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{viewTarget.title}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {viewTarget.submission_type === 'money_request' ? 'Money Request' : 'Proposal / Commercial'} ·{' '}
                Status: {viewTarget.status}
                {viewTarget.requested_amount !== null && viewTarget.requested_amount !== undefined
                  ? ` · Requested: ${formatInr(viewTarget.requested_amount)}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewTarget(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <AttachmentUploader
            entityType="proposal_submission"
            entityId={viewTarget.id}
            title="Submitted Reports, Invoices & Links"
            readOnly
            compact
          />
        </div>
      ) : null}

      {reviewTarget ? (
        <form
          onSubmit={handleReviewSubmit}
          noValidate
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Review Submission: {reviewTarget.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500">Decision: {decision.toUpperCase()}</p>
            </div>
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>

          {actionError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {actionError}
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="review-decision">
                Decision *
              </label>
              <select
                id="review-decision"
                value={decision}
                onChange={(e) => setDecision(e.target.value as CommercialDecision)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="review-amount">
                Verified Amount (INR)
              </label>
              <input
                id="review-amount"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="review-project">
                Project (Optional)
              </label>
              <select
                id="review-project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                <option value="">No linked project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="review-note">
                Decision Note
              </label>
              <input
                id="review-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional review note"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <AttachmentUploader
            entityType="proposal_submission"
            entityId={reviewTarget.id}
            title="Submitted Report Documents & Links"
            readOnly
            compact
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reviewMutation.isPending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {reviewMutation.isPending ? 'Saving...' : 'Confirm Review'}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
